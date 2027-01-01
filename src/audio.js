// 효과음과 배경음악. 효과음은 소리 파일 없이 Web Audio로 합성한다.

const RAIN_VOLUME = 0.015; // 음악보다 훨씬 작게 깔리는 정도

/**
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} output
 */
export function createSfx(ctx, output) {
  // 폭발과 빗소리의 재료가 되는 2초짜리 잡음
  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  /** start에서 바로 커졌다가 duration초 동안 사라지는 음량 */
  function envelope(volume, start, duration) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    gain.connect(output);
    return gain;
  }

  /** from에서 to(Hz)로 미끄러지는 음 */
  function tone(type, from, to, duration, volume, delay = 0) {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    osc.connect(envelope(volume, start, duration));
    osc.start(start);
    osc.stop(start + duration);
  }

  /** 점점 먹먹해지는 잡음 */
  function burst(from, to, duration, volume) {
    const start = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + duration);
    source.connect(filter).connect(envelope(volume, start, duration));
    source.start(start, Math.random() * 0.5, duration);
  }

  let rainGain = null;

  return {
    playerShot() {
      tone('square', 1100, 220, 0.12, 0.09);
      burst(5000, 900, 0.06, 0.12);
    },
    robotShot() {
      tone('sawtooth', 420, 90, 0.22, 0.13);
    },
    /** @param {boolean} big - 시설처럼 큰 폭발 */
    explosion(big = false) {
      const duration = big ? 1.3 : 0.6;
      burst(big ? 2600 : 3500, 70, duration, big ? 0.6 : 0.4);
      tone('sine', big ? 110 : 150, 32, duration * 0.7, big ? 0.5 : 0.35);
    },
    alarm() {
      for (let i = 0; i < 3; i++) {
        tone('square', 880, 840, 0.16, 0.07, i * 0.34);
        tone('square', 660, 630, 0.16, 0.07, i * 0.34 + 0.17);
      }
    },
    /** 단말기가 켜지는 소리 */
    terminal() {
      tone('square', 520, 530, 0.1, 0.08);
      tone('square', 780, 790, 0.18, 0.08, 0.11);
    },
    /** 계속 반복되는 빗소리 */
    startRain() {
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;
      const high = ctx.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = 400;
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 1800; // 높은 소리가 많으면 스피커 잡음처럼 들린다.
      rainGain = ctx.createGain();
      rainGain.gain.value = RAIN_VOLUME;
      source.connect(high).connect(low).connect(rainGain).connect(output);
      source.start();
    },
    /** 실내에서는 빗소리를 끈다. */
    setRain(on) {
      rainGain?.gain.setTargetAtTime(on ? RAIN_VOLUME : 0, ctx.currentTime, 0.4);
    },
  };
}

const MUSIC_VOLUME = 0.5; // 배경음악 크기 (0 ~ 1)
const MUSIC_FADE = 1.5; // 곡이 바뀔 때 겹치는 시간(초)
// end까지 재생하면 loop로 돌아가 반복한다(초). tools/build_music.py의 값과 같아야 한다.
const TRACKS = {
  stealth: { loop: 6, end: 146 },
  battle: { loop: 12.7158, end: 119.9 },
  ending: {}, // 끝까지 재생하고 처음부터 반복
};

/**
 * 배경음악 재생기. 곡은 처음 쓸 때 내려받아서 게임 시작을 늦추지 않는다.
 * @param {BaseAudioContext} ctx
 * @param {AudioNode} output
 */
function createMusic(ctx, output) {
  const buffers = {}; // 곡 이름 -> 디코딩된 소리(Promise)
  let current = null; // 재생 중이거나 재생하려는 곡 이름
  let playing = null; // { source, gain }

  function load(name) {
    buffers[name] ??= fetch(`assets/music/${name}.mp3`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data))
      .catch((error) => {
        // 음악이 없어도 게임은 계속한다. 다음에 다시 시도할 수 있게 지운다.
        console.warn(`배경음악을 불러오지 못했습니다: ${name}`, error);
        delete buffers[name];
        return null;
      });
    return buffers[name];
  }

  function fadeOut({ source, gain }) {
    // 커지는 도중에 바뀌어도 지금 크기에서 자연스럽게 줄어들게 한다.
    const volume = gain.gain.value;
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.setTargetAtTime(0, ctx.currentTime, MUSIC_FADE / 4);
    source.stop(ctx.currentTime + MUSIC_FADE * 2);
  }

  return {
    load,
    /** 이미 나오는 곡이면 끊지 않고 이어 간다. */
    async play(name) {
      if (current === name) return;
      current = name;
      const buffer = await load(name);
      if (current !== name) return; // 받는 동안 다른 곡으로 바뀌었다.
      if (!buffer) {
        current = null;
        return;
      }

      if (playing) fadeOut(playing);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = TRACKS[name].loop ?? 0;
      source.loopEnd = TRACKS[name].end ?? buffer.duration;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(MUSIC_VOLUME, ctx.currentTime + MUSIC_FADE);
      source.connect(gain).connect(output);
      source.start();
      playing = { source, gain };
    },
  };
}

let music = null;

/** @param {'stealth' | 'battle' | 'ending'} name */
export function playMusic(name) {
  music?.play(name);
}

/** 곧 쓸 곡을 미리 받아 둔다. */
export function preloadMusic(name) {
  music?.load(name);
}

const MUTE_KEY = 'fugitive-city-muted';
const VOLUME_KEY = 'fugitive-city-volume';

// 배경음악(music)과 효과음(sfx)의 크기, 0~10. 10이 원래 크기다.
const volumes = { music: 10, sfx: 10 };
const buses = {};

/** @param {'music' | 'sfx'} kind */
export function getVolume(kind) {
  return volumes[kind];
}

/** 크기를 바꾼다. 소리를 꺼 둔 상태였다면 다시 켠다. */
export function changeVolume(game, kind, step) {
  volumes[kind] = Math.min(10, Math.max(0, volumes[kind] + step));
  const bus = buses[kind];
  bus?.gain.setTargetAtTime(volumes[kind] / 10, bus.context.currentTime, 0.03);
  try {
    localStorage.setItem(VOLUME_KEY, JSON.stringify(volumes));
  } catch {
    // 저장하지 못해도 이번 플레이에는 적용된다.
  }
  if (muted) toggleMute(game);
  if (kind === 'sfx') sfx.terminal(); // 바뀐 크기를 바로 들려준다.
}

function loadVolumes() {
  try {
    const saved = JSON.parse(localStorage.getItem(VOLUME_KEY)) ?? {};
    for (const kind of Object.keys(volumes)) {
      if (Number.isInteger(saved[kind]) && saved[kind] >= 0 && saved[kind] <= 10) volumes[kind] = saved[kind];
    }
  } catch {
    // 저장된 값이 없거나 잘못됐으면 원래 크기로 시작한다.
  }
}

// game.sound.mute는 바꾼 직후 이전 값을 돌려줄 수 있어 상태를 따로 기억한다.
let muted = false;

export function isMuted() {
  return muted;
}

/** 오디오를 쓸 수 없는 환경에서는 아무 소리도 내지 않는다. */
export let sfx = { playerShot() {}, robotShot() {}, explosion() {}, alarm() {}, terminal() {}, startRain() {}, setRain() {} };

/** 게임 시작 때 한 번 호출한다. 첫 키 입력이나 클릭 뒤에 소리가 나기 시작한다. */
export function initAudio(game) {
  const { context, destination } = game.sound;
  if (!context) return;
  loadVolumes();
  for (const kind of Object.keys(volumes)) {
    buses[kind] = context.createGain();
    buses[kind].gain.value = volumes[kind] / 10;
    buses[kind].connect(destination);
  }
  sfx = createSfx(context, buses.sfx);
  sfx.startRain();
  music = createMusic(context, buses.music);

  try {
    muted = localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    // 저장소를 못 쓰면 소리를 켠 채로 시작한다.
  }
  game.sound.mute = muted;
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM' && !event.repeat) toggleMute(game);
  });
}

export function toggleMute(game) {
  muted = !muted;
  game.sound.mute = muted;
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // 저장하지 못해도 이번 플레이에는 적용된다.
  }
  game.events.emit('mute-changed');
}

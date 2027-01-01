import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.js';
import { TitleScene } from './scenes/TitleScene.js';
import { StoryScene } from './scenes/StoryScene.js';
import { SoundScene } from './scenes/SoundScene.js';
import { CreditsScene } from './scenes/CreditsScene.js';
import { StealthScene } from './scenes/StealthScene.js';
import { CombatScene } from './scenes/CombatScene.js';
import { SubwayScene } from './scenes/SubwayScene.js';
import { EndingScene } from './scenes/EndingScene.js';
import { ResultScene } from './scenes/ResultScene.js';
import { PauseScene } from './scenes/PauseScene.js';
import { UIScene } from './scenes/UIScene.js';

// 소리를 조금 넉넉히 미리 만들어 두어, 컴퓨터가 바쁠 때 소리가 끊기며 지지직거리지 않게 한다.
const audioContext = window.AudioContext ? new AudioContext({ latencyHint: 'balanced' }) : undefined;

const config = {
  type: Phaser.AUTO,
  parent: 'app',
  width: 960,
  height: 540,
  backgroundColor: '#111318',
  audio: { context: audioContext },
  physics: {
    default: 'matter',
    matter: {
      gravity: { y: 0 },
      debug: false, // true로 바꾸면 벽과 충돌 영역이 보인다
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // 뒤에 있는 씬이 위에 그려진다. UIScene은 숨는 구간들보다 뒤에 있어야 한다.
  scene: [
    BootScene, TitleScene, SoundScene, CreditsScene, StoryScene,
    StealthScene, SubwayScene, UIScene, CombatScene, EndingScene, ResultScene, PauseScene,
  ],
};

const game = new Phaser.Game(config);

// 개발 서버에서만 브라우저 콘솔로 게임 상태를 확인할 수 있게 한다.
if (import.meta.env.DEV) window.__game = game;

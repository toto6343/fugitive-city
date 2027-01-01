"""music/ 원본을 게임용으로 가공해 public/assets/music/ 에 저장한다.

실행: python tools/build_music.py   (numpy와 ffmpeg 필요)

처음부터 end까지 재생한 뒤 loop 지점으로 돌아가 반복한다. 끝부분에 loop 지점 직전의
소리를 겹쳐 넣어 이음매가 튀지 않는다. loop와 end는 src/audio.js의 TRACKS와 같아야 한다.
"""
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'assets' / 'music'
OUT.mkdir(parents=True, exist_ok=True)
RATE = 44100

# eq: 작은 스피커에서 웅웅거리거나 갈라지는 저음을 줄이고, 잘 들리는 중음을 키우는 ffmpeg 필터
# gain(dB): eq를 거친 세 곡의 체감 음량을 -20 LUFS로 맞추는 값
TRACKS = {
    'stealth': {'eq': 'highpass=f=60,bass=g=-10:f=150,treble=g=6:f=400', 'gain': 1.1, 'loop': 6.0, 'end': 146.0, 'fade': 4.0},
    'battle': {'eq': 'highpass=f=45,bass=g=-5:f=120', 'gain': -2.4, 'loop': 12.7158, 'end': 119.9, 'fade': 1.0},  # 박자가 맞는 지점
    'ending': {'eq': 'highpass=f=40', 'gain': 2.0},  # 저절로 잦아들며 끝나므로 그대로 반복한다.
}

for name, t in TRACKS.items():
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', str(ROOT / 'music' / f'{name}.mp3'),
         '-af', t['eq'], '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    a = np.frombuffer(raw, 'f4').reshape(-1, 2) * 10 ** (t['gain'] / 20)
    if 'loop' in t:
        loop, end, n = (round(t[k] * RATE) for k in ('loop', 'end', 'fade'))
        k = np.linspace(0, np.pi / 2, n)[:, None]
        tail = a[end - n:end] * np.cos(k) + a[loop - n:loop] * np.sin(k)
        # 압축 때문에 끝이 잘려도 괜찮게 loop 뒤의 소리를 조금 더 붙인다.
        a = np.concatenate([a[:end - n], tail, a[loop:loop + RATE // 2]])
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-',
         '-map_metadata', '-1', '-b:a', '160k', str(OUT / f'{name}.mp3')],
        input=np.clip(a, -1, 1).astype('f4').tobytes(), check=True)
    print(name, 'peak', round(float(np.abs(a).max()), 2), 'sec', round(len(a) / RATE, 2))

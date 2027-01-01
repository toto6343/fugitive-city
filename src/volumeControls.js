import { changeVolume, getVolume } from './audio.js';
import { addButton, addText } from './ui.js';

const ROWS = [
  { kind: 'music', name: '배경음악' },
  { kind: 'sfx', name: '효과음' },
];
const ROW_HEIGHT = 44;

/** 배경음악과 효과음 크기 조절 줄. 위아래로 고르고 좌우로 바꾸거나, 화살표를 클릭한다. */
export function addVolumeControls(scene, top) {
  const center = scene.scale.width / 2;
  let selected = 0;

  const rows = ROWS.map(({ kind, name }, i) => {
    const y = top + i * ROW_HEIGHT;
    const change = (step) => {
      selected = i;
      changeVolume(scene.game, kind, step);
      refresh();
    };
    const label = addText(scene, center - 200, y, name, 20).setOrigin(0, 0.5);
    addButton(scene, center - 80, y, '◀', 24, '#4ade80', () => change(-1));
    const bar = scene.add.graphics();
    addButton(scene, center + 120, y, '▶', 24, '#4ade80', () => change(1));
    const value = addText(scene, center + 200, y, '', 18).setOrigin(1, 0.5);
    return { kind, y, change, label, bar, value };
  });
  addText(scene, center, top + ROWS.length * ROW_HEIGHT - 4, '위아래: 고르기   좌우: 크기 바꾸기', 14, '#94a3b8');

  function refresh() {
    rows.forEach(({ kind, y, label, bar, value }, i) => {
      const volume = getVolume(kind);
      label.setColor(i === selected ? '#fde68a' : '#cbd5e1');
      value.setText(`${volume * 10}%`);
      bar.clear();
      for (let n = 0; n < 10; n += 1) {
        bar.fillStyle(n < volume ? 0x4ade80 : 0x334155).fillRect(center - 58 + n * 16, y - 9, 12, 18);
      }
    });
  }

  const select = (step) => {
    selected = (selected + step + rows.length) % rows.length;
    refresh();
  };
  const { keyboard } = scene.input;
  keyboard.on('keydown-UP', () => select(-1));
  keyboard.on('keydown-DOWN', () => select(1));
  keyboard.on('keydown-LEFT', () => rows[selected].change(-1));
  keyboard.on('keydown-RIGHT', () => rows[selected].change(1));
  refresh();
}

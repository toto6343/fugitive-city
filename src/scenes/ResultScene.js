import Phaser from 'phaser';
import { getDifficulty } from '../difficulty.js';
import { addText, blink, onConfirm } from '../ui.js';

function formatTime(ms) {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}분 ${seconds % 60}초`;
}

// 플레이 기록: 뉴스가 말하지 않은 것까지 보여준다.
export class ResultScene extends Phaser.Scene {
  constructor() {
    super('ResultScene');
  }

  /** @param {{record: {time: number, caught: number}, robots: number}} data */
  create({ record, robots }) {
    const { width, height } = this.scale;
    this.add.image(width / 2, height / 2, 'ending_bg').setDisplaySize(width, height);
    this.add.rectangle(0, 0, width, height, 0x05060a, 0.8).setOrigin(0);

    addText(this, width / 2, 96, '뉴스에 나오지 않은 기록', 36);
    const rows = [
      ['난이도', getDifficulty().name],
      ['탈출하는 데 걸린 시간', formatTime(record.time)],
      ['붙잡히거나 쓰러진 횟수', `${record.caught}번`],
      ['멈춰 세운 로봇', `${robots}대`],
      ['나를 구하고 돌아오지 못한 사람', '1명 (보도되지 않음)'],
    ];
    rows.forEach(([name, value], i) => {
      const y = 176 + i * 46;
      const color = i === rows.length - 1 ? '#fde68a' : '#ffffff';
      addText(this, width / 2 - 20, y, name, 20, '#cbd5e1').setOrigin(1, 0.5);
      addText(this, width / 2 + 20, y, value, 20, color).setOrigin(0, 0.5);
    });

    blink(this, addText(this, width / 2, height - 50, '[ 스페이스바 또는 클릭 ]', 18, '#4ade80'));
    this.cameras.main.fadeIn(600);
    onConfirm(this, () => this.scene.start('CreditsScene'), 800);
  }
}

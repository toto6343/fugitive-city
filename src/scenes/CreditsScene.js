import Phaser from 'phaser';
import { CREDITS, MAKER } from '../credits.js';
import { addText, blink, onConfirm } from '../ui.js';

// 출처 화면: 타이틀에서 열거나, 플레이 기록 뒤에 나온다.
export class CreditsScene extends Phaser.Scene {
  constructor() {
    super('CreditsScene');
  }

  create() {
    const { width, height } = this.scale;
    this.add.image(width / 2, height / 2, 'title_bg').setDisplaySize(width, height);
    this.add.rectangle(0, 0, width, height, 0x05060a, 0.8).setOrigin(0);

    addText(this, width / 2, 52, '도망자', 40);
    let y = 108;
    const sections = MAKER ? [{ title: '만든 사람', lines: [MAKER] }, ...CREDITS] : CREDITS;
    for (const { title, lines } of sections) {
      addText(this, width / 2, y, title, 15, '#67e8f9');
      y += 25;
      for (const line of lines) {
        addText(this, width / 2, y, line, 18);
        y += 25;
      }
      y += 12;
    }

    blink(this, addText(this, width / 2, height - 28, '[ 스페이스바 또는 클릭으로 처음 화면 ]', 18, '#4ade80'));
    this.cameras.main.fadeIn(400);
    const leave = () => this.scene.start('TitleScene');
    onConfirm(this, leave, 400);
    this.input.keyboard.once('keydown-ESC', leave);
  }
}

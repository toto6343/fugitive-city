import Phaser from 'phaser';
import { addButton, addText } from '../ui.js';
import { addVolumeControls } from '../volumeControls.js';

// 타이틀에서 여는 소리 설정. 게임 중에는 일시정지 화면에서 바꾼다.
export class SoundScene extends Phaser.Scene {
  constructor() {
    super('SoundScene');
  }

  create() {
    const { width, height } = this.scale;
    this.add.image(width / 2, height / 2, 'title_bg').setDisplaySize(width, height);
    this.add.rectangle(0, 0, width, height, 0x05060a, 0.75).setOrigin(0);

    addText(this, width / 2, 130, '소리 설정', 44);
    addVolumeControls(this, 230);
    const leave = () => this.scene.start('TitleScene');
    addButton(this, width / 2, 400, '처음 화면으로 (ESC)', 24, '#4ade80', leave);
    for (const key of ['ESC', 'SPACE', 'V']) this.input.keyboard.on(`keydown-${key}`, (event) => event.repeat || leave());
  }
}

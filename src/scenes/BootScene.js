import Phaser from 'phaser';
import { initAudio } from '../audio.js';
import { addText } from '../ui.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    this.failed = [];
    this.load.on('loaderror', (file) => this.failed.push(file.key));

    this.load.setPath('assets/');
    for (const key of ['title_bg', 'stage_bg', 'ending_bg', 'news_bg', 'subway_bg']) this.load.image(key, `${key}.webp`);
    for (const dir of ['N', 'NE', 'E', 'SE', 'S']) {
      this.load.image(`player_${dir}`, `player_${dir}.png`);
      this.load.image(`walk_${dir}`, `walk_${dir}.png`);
    }
    for (const key of ['robot', 'robot_walk', 'robot_back', 'robot_back_walk']) this.load.image(key, `${key}.png`);
    this.load.image('barrier', 'barrier.png');
    for (const key of ['sign', 'gate1', 'gate2', 'gate3', 'pillar1', 'pillar2']) {
      this.load.image(`subway_${key}`, `subway_${key}.png`);
    }
  }

  create() {
    if (this.failed.length) {
      const { width, height } = this.scale;
      addText(this, width / 2, height / 2, `이미지를 불러오지 못했습니다\n${this.failed.join(', ')}`, 20, '#f87171');
      return;
    }
    initAudio(this.game);
    this.scene.start('TitleScene');
  }
}

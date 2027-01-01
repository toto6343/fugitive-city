import Phaser from 'phaser';
import { playMusic, sfx } from '../audio.js';
import { getDifficulty, toggleDifficulty } from '../difficulty.js';
import { loadSave, resumeRun, startRun } from '../progress.js';
import { addButton, addText, blink, onConfirm } from '../ui.js';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create() {
    const { width, height } = this.scale;
    playMusic('stealth');
    sfx.setRain(true);

    this.add.image(width / 2, height / 2, 'title_bg').setDisplaySize(width, height);
    this.add.rectangle(0, 0, width, height, 0x05060a, 0.45).setOrigin(0);

    addText(this, width / 2, height / 2 - 40, '도망자', 84);
    addText(this, width / 2, height / 2 + 26, 'THE FUGITIVE CITY', 20, '#67e8f9');
    addText(this, width / 2, height / 2 + 86, '로봇의 시야를 피해 도시를 탈출하세요\n이동: 방향키 또는 WASD   소리 켜기/끄기: M', 16, '#d1d5db');

    const label = () => `난이도: ◀ ${getDifficulty().name} ▶`;
    const level = addText(this, width / 2, height / 2 + 138, label(), 20, '#fde68a').setInteractive({ useHandCursor: true });
    const change = () => {
      toggleDifficulty();
      level.setText(label());
    };
    this.input.keyboard.on('keydown-LEFT', change);
    this.input.keyboard.on('keydown-RIGHT', change);
    // 난이도 글자를 눌렀을 때 게임이 바로 시작되지 않게 한다.
    level.on('pointerdown', (pointer, x, y, event) => {
      event.stopPropagation();
      change();
    });

    const save = loadSave();
    const startNew = () => {
      startRun();
      this.scene.start('StoryScene', { name: 'intro', nextData: { activated: 0 } });
    };
    const resume = () => {
      resumeRun(save);
      this.scene.start(save.scene, save.data);
    };
    if (save) {
      addButton(this, width / 2 - 180, height - 26, '처음부터 시작 (N)', 15, '#cbd5e1', startNew);
      this.input.keyboard.once('keydown-N', startNew);
    }

    const openSound = () => this.scene.start('SoundScene');
    const openCredits = () => this.scene.start('CreditsScene');
    addButton(this, width / 2 - (save ? 20 : 90), height - 26, '소리 설정 (V)', 15, '#cbd5e1', openSound);
    addButton(this, width / 2 + (save ? 150 : 90), height - 26, '만든 사람들 (C)', 15, '#cbd5e1', openCredits);
    this.input.keyboard.once('keydown-V', openSound);
    this.input.keyboard.once('keydown-C', openCredits);

    blink(this, addText(this, width / 2, height - 70, `[ 스페이스바 또는 클릭으로 ${save ? `이어하기: ${save.place}` : '시작'} ]`, 22, '#4ade80'));

    onConfirm(this, save ? resume : startNew);
  }
}

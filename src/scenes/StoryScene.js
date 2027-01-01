import Phaser from 'phaser';
import { playMusic, sfx } from '../audio.js';
import { checkpoint } from '../progress.js';
import { STORIES } from '../story.js';
import { addText, blink } from '../ui.js';

const TYPE_INTERVAL = 55; // 글자가 나타나는 간격(ms)

// 도입부와 구간 사이의 이야기: 그림 위에 자막이 한 글자씩 나온다.
export class StoryScene extends Phaser.Scene {
  constructor() {
    super('StoryScene');
  }

  /**
   * @param {string} data.name - STORIES의 이름
   * @param {object} [data.nextData] - 다음 씬에 넘길 값
   */
  create({ name, nextData = {} }) {
    const { width, height } = this.scale;
    this.story = STORIES[name];
    this.nextData = nextData;
    if (this.story.save) checkpoint(this.story.next, nextData);
    playMusic(this.story.music);
    sfx.setRain(this.story.rain);
    this.cut = -1;
    this.leaving = false;

    this.picture = this.add.image(width / 2, height / 2, this.story.cuts[0].image);
    this.add.rectangle(0, height - 150, width, 150, 0x05060a, 0.85).setOrigin(0);
    this.caption = addText(this, width / 2, height - 90, '', 24, '#ffffff', { lineSpacing: 8 });
    this.nextHint = addText(this, width / 2, height - 24, '[ 스페이스바 또는 클릭 ]', 14, '#4ade80');
    blink(this, this.nextHint);
    addText(this, width - 16, 20, 'ESC 건너뛰기', 14, '#cbd5e1').setOrigin(1, 0.5);

    // 키를 누르고 있을 때 반복되는 입력으로 자막이 넘어가지 않게 한다.
    this.input.keyboard.on('keydown-SPACE', (event) => event.repeat || this._advance());
    this.input.keyboard.once('keydown-ESC', () => this._leave());
    this.input.on('pointerdown', () => this._advance());
    this._showCut(0);
  }

  _showCut(index) {
    const { image, text } = this.story.cuts[index];
    const { width, height } = this.scale;
    this.cut = index;
    this.fullText = text;
    this.caption.setText('');
    this.nextHint.setVisible(false);

    this.tweens.killTweensOf(this.picture);
    this.picture.setTexture(image).setDisplaySize(width, height);
    this.tweens.add({ targets: this.picture, scale: this.picture.scale * 1.08, duration: 9000 });
    this.cameras.main.fadeIn(500);

    this.typing = this.time.addEvent({
      delay: TYPE_INTERVAL,
      repeat: text.length - 1,
      callback: () => {
        this.caption.setText(text.slice(0, this.caption.text.length + 1));
        if (this.caption.text === text) this.nextHint.setVisible(true);
      },
    });
  }

  /** 자막이 나오는 중이면 끝까지 보여주고, 다 나왔으면 다음 컷으로 */
  _advance() {
    if (this.leaving) return;
    if (this.caption.text !== this.fullText) {
      this.typing.remove();
      this.caption.setText(this.fullText);
      this.nextHint.setVisible(true);
    } else if (this.cut + 1 < this.story.cuts.length) {
      this._showCut(this.cut + 1);
    } else {
      this._leave();
    }
  }

  _leave() {
    if (this.leaving) return;
    this.leaving = true;
    this.typing.remove();
    this.cameras.main.fadeOut(400);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(this.story.next, this.nextData));
  }
}

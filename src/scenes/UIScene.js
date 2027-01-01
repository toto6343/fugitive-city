import Phaser from 'phaser';
import { addText } from '../ui.js';

const STATUS = {
  safe: ['상태: 안전', '#4ade80'],
  noticed: ['상태: 들키기 직전! 시야를 벗어나세요', '#fb923c'],
  searching: ['상태: 수색 중', '#facc15'],
  discovered: ['상태: 발각!', '#f87171'],
};

// 숨어서 이동하는 구간(SneakScene)의 목표, 상태, 소지품, 안내를 보여준다.
export class UIScene extends Phaser.Scene {
  constructor() {
    super('UIScene');
  }

  /** @param {{from: string}} data - 정보를 보여줄 씬의 이름 */
  create({ from }) {
    this.messageTimer = null;
    this.goalText = addText(this, 14, 12, '', 16).setOrigin(0);
    this.statusText = addText(this, 14, 36, '', 16).setOrigin(0);
    this.itemsText = addText(this, 14, 60, '', 14, '#7dd3fc', { align: 'left' }).setOrigin(0);
    this.message = addText(this, this.scale.width / 2, 520, '', 18);

    const sneak = this.scene.get(from);
    const handlers = {
      goal: (text) => this.goalText.setText(text),
      status: this._showStatus,
      items: (text) => this.itemsText.setText(text),
      say: this._say,
    };
    handlers.goal(sneak.goal);
    this._showStatus(sneak.status ?? 'safe');
    handlers.items(sneak.items);
    if (sneak.firstMessage) this._say(...sneak.firstMessage);

    for (const [event, handler] of Object.entries(handlers)) sneak.events.on(event, handler, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const [event, handler] of Object.entries(handlers)) sneak.events.off(event, handler, this);
    });
  }

  _say(text, color, duration) {
    this.messageTimer?.remove();
    this.message.setText(text).setColor(color);
    this.messageTimer = this.time.delayedCall(duration, () => this.message.setText(''));
  }

  _showStatus(status) {
    const [text, color] = STATUS[status];
    this.tweens.killTweensOf(this.statusText);
    this.statusText.setText(text).setColor(color).setAlpha(1);
    if (status === 'discovered') {
      this.tweens.add({ targets: this.statusText, alpha: 0.2, duration: 150, yoyo: true, repeat: 3 });
    }
  }
}

import Phaser from 'phaser';
import { OVERLAY_DEPTH, addText } from '../ui.js';

const MAX_HP = 8;

/** 배경 그림에 있는 시설(감시탑, 전광판). 표시와 체력을 덧그리고, 부서지면 불타게 한다. */
export class Facility {
  constructor(scene, data) {
    this.scene = scene;
    this.data = data;
    this.x = data.x;
    this.y = data.y;
    this.hp = MAX_HP;
    this.view = new Phaser.Geom.Rectangle(data.view.x, data.view.y, data.view.w, data.view.h);

    this.ring = scene.add.ellipse(this.x, this.y, 34, 16).setStrokeStyle(2, 0xfb923c).setDepth(1).setVisible(false);
    this.label = addText(scene, this.view.centerX, Math.max(66, this.view.y - 12), `${data.name} ▼`, 13, '#fb923c');
    this.label.setDepth(OVERLAY_DEPTH - 1).setVisible(false);
    this.bar = scene.add.graphics().setDepth(OVERLAY_DEPTH - 1);
  }

  /** 무기를 주운 뒤부터 목표로 표시한다. */
  showMarker() {
    this.ring.setVisible(true);
    this.label.setVisible(true);
  }

  get destroyed() {
    return this.hp <= 0;
  }

  /** 맞아서 부서지면 true */
  hit() {
    this.hp -= 1;
    this.bar.clear();
    if (this.destroyed) {
      this._burn();
      return true;
    }
    const { x, y } = this.label;
    this.bar.fillStyle(0x05060a, 0.8).fillRect(x - 25, y + 10, 50, 6);
    this.bar.fillStyle(0xfb923c, 1).fillRect(x - 24, y + 11, (48 * this.hp) / MAX_HP, 4);
    return false;
  }

  /** 이미 부서진 상태로 만든다. (버티기 전투부터 다시 시작할 때) */
  destroyNow() {
    this.hp = 0;
    this._burn();
  }

  _burn() {
    this.ring.destroy();
    this.label.destroy();
    if (this.data.screen) {
      const points = this.data.screen.map(([x, y]) => ({ x, y }));
      this.scene.add.graphics().setDepth(1).fillStyle(0x07080d, 0.85).fillPoints(points, true);
    }
    const { centerX, y, width } = this.view;
    const fires = width > 100 ? [-70, -15, 45] : [0];
    for (const offset of fires) {
      this.scene.add
        .particles(centerX + offset, y + (width > 100 ? 95 - offset * 0.36 : 22), 'spark', {
          speedY: { min: -45, max: -15 },
          speedX: { min: -8, max: 8 },
          scale: { start: 1.5, end: 0 },
          alpha: { start: 0.8, end: 0 },
          tint: [0xfde047, 0xfb923c, 0xef4444],
          lifespan: 800,
          frequency: 45,
          blendMode: 'ADD',
        })
        .setDepth(2);
    }
  }
}

import { OVERLAY_DEPTH, addText, blink } from '../ui.js';

export const TERMINAL_RANGE = 24; // 이 거리 안에 멈춰 서면 켜지기 시작한다.

/** 은신 구간의 단말기와 지하철역의 배전함. 차례가 되면 노랗게 빛나고, 앞에 가만히 서 있으면 켜진다. */
export class Terminal {
  /**
   * @param {{x:number, y:number}} data - 플레이어가 서는 바닥 위치
   * @param {{hackTime:number, hackDecay:number}} level
   * @param {string} name - 머리 위에 보일 이름
   */
  constructor(scene, { x, y }, { hackTime, hackDecay }, name = '단말기 ▼') {
    this.name = name;
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.hackTime = hackTime;
    this.hackDecay = hackDecay;
    this.progress = 0;
    this.active = false;

    this.box = scene.add.graphics().setDepth(y - 8);
    this.bar = scene.add.graphics().setDepth(OVERLAY_DEPTH - 1);
    this._drawBox(0x64748b);
  }

  /** 켤 차례가 되었음을 표시한다. */
  highlight() {
    const { x, y } = this;
    this.ring = this.scene.add.ellipse(x, y, 44, 20, 0xfacc15, 0.15).setStrokeStyle(2, 0xfacc15).setDepth(1);
    blink(this.scene, this.ring);
    this.label = addText(this.scene, x, y - 60, this.name, 13, '#facc15').setDepth(OVERLAY_DEPTH - 1);
    this._drawBox(0xfacc15);
  }

  /** 이번에 켜지면 true */
  update(delta, player, moving) {
    const near = Math.hypot(player.x - this.x, player.y - this.y) < TERMINAL_RANGE;
    this.progress = Math.max(0, this.progress + (near && !moving ? delta : -delta * this.hackDecay));
    if (this.progress >= this.hackTime) {
      this.activate();
      return true;
    }
    this._drawBar();
    return false;
  }

  activate() {
    this.active = true;
    this.bar.clear();
    this.label?.destroy();
    this.ring?.destroy();
    this._drawBox(0x4ade80);
  }

  /** 켜진 단말기를 다시 켤 수 있는 상태로 되돌린다. */
  reset() {
    this.active = false;
    this.progress = 0;
    this._drawBox(0x64748b);
  }

  _drawBar() {
    this.bar.clear();
    if (this.progress === 0) return;
    this.bar.fillStyle(0x05060a, 0.85).fillRect(this.x - 26, this.y - 50, 52, 7);
    this.bar.fillStyle(0xfacc15, 1).fillRect(this.x - 25, this.y - 49, (50 * this.progress) / this.hackTime, 5);
  }

  _drawBox(color) {
    const { x } = this;
    const y = this.y - 8;
    this.box.clear();
    this.box.fillStyle(0x000000, 0.4).fillEllipse(x, y, 26, 9);
    this.box.fillStyle(0x0b0d14).fillRect(x - 10, y - 32, 20, 33);
    this.box.fillStyle(0x475569).fillRect(x - 8, y - 30, 16, 29);
    this.box.fillStyle(0x0b0d14).fillRect(x - 7, y - 28, 14, 12);
    this.box.fillStyle(color).fillRect(x - 5, y - 26, 10, 2).fillRect(x - 5, y - 22, 6, 2).fillRect(x + 3, y - 12, 3, 3);
    this.box.fillStyle(color, 0.25).fillRect(x - 7, y - 28, 14, 12);
  }
}

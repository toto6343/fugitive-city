import { playMusic, preloadMusic, sfx } from '../audio.js';
import { getDifficulty } from '../difficulty.js';
import { Robot } from '../entities/Robot.js';
import { Terminal } from '../entities/Terminal.js';
import { checkpoint } from '../progress.js';
import { OVERLAY_DEPTH, addText, blink } from '../ui.js';
import {
  FUSES, GATE, LATE_ROBOT, POWER_BOX, STAIRS, SUBWAY_PATROLS, SUBWAY_START, createSubwayMap,
} from '../world/SubwayMap.js';
import { STUN_TIME, SneakScene } from './SneakScene.js';

const DARK_DEPTH = OVERLAY_DEPTH - 10;
const STUN_RANGE = 200; // 총으로 로봇을 멈출 수 있는 거리
const FUSE_RANGE = 22;
const STAIRS_RANGE = 26;
// 배경에서 잘라낸 그림. 캐릭터의 발이 depth보다 위(뒤)에 있으면 가린다.
const PROPS = [
  { key: 'subway_sign', x: 467, y: 172, depth: 246 },
  { key: 'subway_gate1', x: 606, y: 203, depth: 256 },
  { key: 'subway_gate2', x: 640, y: 220, depth: 272 },
  { key: 'subway_gate3', x: 671, y: 239, depth: 290 },
  { key: 'subway_pillar1', x: 722, y: 194, depth: 325 },
  { key: 'subway_pillar2', x: 545, y: 295, depth: 430 },
];

// 지하철역: 정전된 역에서 퓨즈를 하나씩 배전함으로 옮겨 전기를 켜고, 불이 켜지면 몰려오는 로봇을 피해 계단으로 달린다.
export class SubwayScene extends SneakScene {
  constructor() {
    super('SubwayScene');
  }

  /**
   * @param {{robots:number, facilities:number}} data.damage - 전투 구간에서 부순 수. 엔딩에 그대로 넘긴다.
   * @param {boolean[]} [data.inserted] - 이미 끼운 퓨즈 (다시 시도할 때)
   * @param {boolean} [data.powered] - 이미 전기가 들어왔는지 (다시 시도할 때)
   */
  create({ damage = {}, inserted = FUSES.map(() => false), powered = false } = {}) {
    playMusic(powered ? 'battle' : 'stealth');
    preloadMusic('ending');
    sfx.setRain(false);

    const level = getDifficulty();
    this.damage = damage;
    this.inserted = [...inserted];
    this.carrying = null; // 들고 있는 퓨즈 번호. 한 번에 하나만 들 수 있다.
    this.powered = false;
    this.charges = level.gunCharges;
    checkpoint('SubwayScene', { damage, inserted, powered });
    this.patrolIds = level.patrols;
    this.setup({
      map: createSubwayMap(),
      background: 'subway_bg',
      start: powered ? POWER_BOX : SUBWAY_START,
      patrols: this.patrolIds.map((id) => SUBWAY_PATROLS[id][powered ? 1 : 0]),
    });
    for (const { key, x, y, depth } of PROPS) this.add.image(x, y, key).setOrigin(0).setDepth(depth);

    this.box = new Terminal(this, POWER_BOX, { ...level, hackTime: level.fuseTime }, '배전함 ▼');
    this.fuses = FUSES.map((data, i) => (this.inserted[i] ? null : this._createFuse(data)));
    this._createGate();
    this._createDarkness();
    this.beam = this.add.graphics().setDepth(OVERLAY_DEPTH - 2);

    this.input.keyboard.on('keydown-SPACE', (event) => event.repeat || this._fire());
    this.input.on('pointerdown', () => this._fire());
    this.cameras.main.fadeIn(600);

    if (powered) {
      this.box.activate();
      this._powerOn();
      return;
    }
    this._refreshGoal();
    if (!this.inserted.some(Boolean)) {
      this.say(`버려진 지하철역. 전기가 끊겨 개찰구가 잠겼다. 퓨즈 ${FUSES.length}개를 끼우자`, '#facc15', 6000);
      this.time.delayedCall(6200, () => {
        if (this.finished || this.powered) return;
        this.say('총의 배터리가 거의 없다. 스페이스바로 가까운 로봇을 잠깐 멈출 수 있다', '#7dd3fc', 6000);
      });
    }
  }

  get insertedCount() {
    return this.inserted.filter(Boolean).length;
  }

  get items() {
    const fuse = this.carrying === null ? '' : '퓨즈를 들고 있음';
    return [`총 ${this.charges}발 (스페이스바: 로봇 멈추기)`, super.items, fuse].filter(Boolean).join('\n');
  }

  _createFuse({ x, y }) {
    const ring = this.add.ellipse(x, y, 34, 16, 0xfacc15, 0.2).setStrokeStyle(2, 0xfacc15).setDepth(1);
    blink(this, ring);
    const fuse = this.add.graphics().setDepth(y - 1);
    fuse.fillStyle(0x0b0d14).fillRect(x - 5, y - 17, 10, 18);
    fuse.fillStyle(0xfde68a).fillRect(x - 3, y - 13, 6, 10);
    fuse.fillStyle(0xcbd5e1).fillRect(x - 4, y - 16, 8, 3).fillRect(x - 4, y - 3, 8, 3);
    const label = addText(this, x, y - 32, '퓨즈 ▼', 13, '#facc15').setDepth(OVERLAY_DEPTH - 1);
    return { x, y, parts: [ring, fuse, label] };
  }

  _createGate() {
    const [x1, y1, x2, y2] = GATE;
    this.gateLine = this.add.graphics().setDepth(DARK_DEPTH + 1);
    this.gateLine.lineStyle(3, 0xf87171, 0.8).lineBetween(x1, y1 - 14, x2, y2 - 14);
    this.gateLabel = addText(this, (x1 + x2) / 2, y1 - 62, '개찰구 (잠김)', 13, '#f87171').setDepth(OVERLAY_DEPTH - 1);
  }

  /** 플레이어 둘레만 보이는 어둠. 구멍 뚫린 큰 그림을 플레이어를 따라 움직인다. */
  _createDarkness() {
    const { width, height } = this.scale;
    if (!this.textures.exists('darkness')) {
      // 화면의 두 배 크기를 절반 해상도로 만든다.
      const texture = this.textures.createCanvas('darkness', width, height);
      const ctx = texture.getContext();
      const hole = ctx.createRadialGradient(width / 2, height / 2, 25, width / 2, height / 2, 85);
      hole.addColorStop(0, 'rgba(2, 4, 10, 0)');
      hole.addColorStop(1, 'rgba(2, 4, 10, 0.8)');
      ctx.fillStyle = hole;
      ctx.fillRect(0, 0, width, height);
      texture.refresh();
    }
    this.darkness = this.add.image(0, 0, 'darkness').setScale(2).setDepth(DARK_DEPTH);
    this._moveDarkness();
    // 로봇의 손전등 불빛은 어둠 속에서도 보인다.
    this.robots.forEach((robot) => robot.visionGfx.setDepth(DARK_DEPTH + 1));
  }

  _moveDarkness() {
    this.darkness.setPosition(this.player.x, this.player.y - 25);
  }

  _refreshGoal() {
    if (this.powered) this.setGoal('목표: 계단으로 달아나기');
    else if (this.carrying !== null) this.setGoal(`목표: 배전함에 퓨즈 끼우기 ${this.insertedCount}/${FUSES.length}`);
    else this.setGoal(`목표: 퓨즈 가져오기 ${this.insertedCount}/${FUSES.length}`);
  }

  _takeFuse(index) {
    sfx.terminal();
    this.fuses[index].parts.forEach((part) => part.destroy());
    this.fuses[index] = null;
    this.carrying = index;
    this.box.highlight();
    this._refreshGoal();
    this.events.emit('items', this.items);
    this.say('퓨즈를 들었다! 배전함으로 가져가 앞에 가만히 서 있으세요', '#facc15', 4000);
  }

  _insertFuse() {
    this.inserted[this.carrying] = true;
    this.carrying = null;
    checkpoint('SubwayScene', { damage: this.damage, inserted: this.inserted, powered: this.insertedCount === FUSES.length });
    this.events.emit('items', this.items);
    if (this.insertedCount === FUSES.length) {
      this._powerOn();
      return;
    }
    sfx.terminal();
    this.box.reset();
    this._refreshGoal();
    this.say(`퓨즈를 끼웠다! ${FUSES.length - this.insertedCount}개 남았다`, '#facc15', 3000);
  }

  /** 불이 켜지고 개찰구가 열리지만, 로봇들이 배전함으로 몰려온다. */
  _powerOn() {
    this.powered = true;
    playMusic('battle');
    sfx.terminal();
    sfx.alarm();
    this.map.openGate();
    this.matter.world.remove(this.gateBody);
    this.gateLine.destroy();
    this.gateLabel.setText('개찰구 (열림)').setColor('#4ade80');
    this.tweens.add({ targets: this.darkness, alpha: 0, duration: 900 });

    blink(this, this.add.ellipse(STAIRS.x, STAIRS.y, STAIRS.w, STAIRS.h, 0x4ade80, 0.4).setStrokeStyle(2, 0x4ade80).setDepth(1));
    addText(this, STAIRS.x, STAIRS.y - 44, '계단 ▼', 14, '#4ade80').setDepth(OVERLAY_DEPTH - 1);

    this.robots.forEach((robot, i) => robot.setPatrol(SUBWAY_PATROLS[this.patrolIds[i]][1]));
    this.robots.push(new Robot(this, [LATE_ROBOT, POWER_BOX], this.map));
    // 갑자기 밝아져 눈부신 동안 멈췄다가, 배전함 쪽으로 달려온다.
    this.robots.forEach((robot) => {
      robot.stun(getDifficulty().blindTime);
      robot.investigate(this.player);
    });
    this._refreshGoal();
    this.say('불이 켜졌다! 로봇들이 눈부셔하는 사이 개찰구를 지나 계단으로!', '#4ade80', 5000);
  }

  /** 가장 가까운 로봇을 쏘아 잠깐 멈춘다. */
  _fire() {
    if (this.finished || this.charges === 0) return;
    const { x, y } = this.player;
    const dist = (r) => Math.hypot(r.x - x, r.y - y);
    const target = this.robots
      .filter((r) => !r.stunned && dist(r) < STUN_RANGE && this.map.hasLineOfSight(x, y, r.x, r.y))
      .sort((a, b) => dist(a) - dist(b))[0];
    if (!target) {
      this.say('쏠 수 있는 로봇이 가까이에 없다', '#cbd5e1', 1500);
      return;
    }
    this.charges -= 1;
    this.player.face(Math.atan2(target.y - y, target.x - x));
    target.stun(STUN_TIME);
    sfx.playerShot();
    this.beam.clear().setAlpha(1);
    this.beam.lineStyle(7, 0x67e8f9, 0.3).lineBetween(x, y - 22, target.x, target.y - 30);
    this.beam.lineStyle(3, 0x67e8f9, 1).lineBetween(x, y - 22, target.x, target.y - 30);
    this.tweens.killTweensOf(this.beam);
    this.tweens.add({ targets: this.beam, alpha: 0, duration: 250 });
    this.events.emit('items', this.items);
  }

  update(time, delta) {
    if (this.finished) return;
    const moving = this.updateSneak(delta);
    this._moveDarkness();
    if (this.finished) return;

    const near = (p, range) => Math.hypot(this.player.x - p.x, this.player.y - p.y) < range;
    if (this.carrying === null) {
      const index = this.fuses.findIndex((fuse) => fuse && near(fuse, FUSE_RANGE));
      if (index >= 0) this._takeFuse(index);
    } else if (this.box.update(delta, this.player, moving)) {
      this._insertFuse();
    }
    if (this.powered && near(STAIRS, STAIRS_RANGE)) this.leaveTo('EndingScene', this.damage);
  }

  retryInfo() {
    let tip = '어두워도 로봇의 불빛은 보입니다. 불빛이 지나간 뒤에 움직이세요.';
    if (this.powered) tip = '전기는 켜진 채로 시작합니다. 앞을 막는 로봇은 총으로 멈추세요.';
    else if (this.insertedCount) tip = `끼운 퓨즈 ${this.insertedCount}개는 그대로 유지됩니다.`;
    return { tip, data: { damage: this.damage, inserted: this.inserted, powered: this.powered } };
  }
}

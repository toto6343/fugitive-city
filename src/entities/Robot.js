import Phaser from 'phaser';
import { getDifficulty } from '../difficulty.js';

// 로봇 적 AI 상태머신. 은신 구간은 PATROL/CHASE/ALERT만 쓴다.
export const RobotState = {
  PATROL: 'PATROL',
  CHASE: 'CHASE',
  ALERT: 'ALERT', // 플레이어를 놓쳤지만 마지막 위치를 살피는 중
  ATTACK: 'ATTACK', // 멈춰서 조준 후 발사 (전투 구간의 CombatRobot만 사용)
};

const SCALE = 0.37;
const VISION_ANGLE = Phaser.Math.DegToRad(70); // 시야각 전체
const PATROL_SPEED = 0.8; // 물리 스텝(1/60초)당 px
const SEARCH_TIME = 2000; // 마지막 위치에서 두리번거리는 시간(ms)
const REPATH_TIME = 250; // 추격 중 경로를 다시 찾는 간격(ms)

export class Robot {
  /**
   * @param {{x:number,y:number}[]} patrolPoints - 순찰 경로 (첫 지점에서 시작)
   * @param {import('../world/NavMap.js').NavMap} map
   */
  constructor(scene, patrolPoints, map) {
    const { x, y } = patrolPoints[0];
    this.level = getDifficulty();
    this.map = map;
    this.matter = scene.matter;
    this.patrolPoints = patrolPoints;
    this.patrolIndex = 1 % patrolPoints.length;
    this.path = null;
    this.repathTimer = 0;

    this.state = RobotState.PATROL;
    this.searchTimer = 0;
    this.stunTimer = 0;
    this.noticeTimer = 0; // 순찰 중 플레이어가 시야에 머문 시간(ms)
    this.lastKnownPlayerPos = null;
    const next = patrolPoints[this.patrolIndex];
    this.facingAngle = Math.atan2(next.y - y, next.x - x);

    this.body = scene.matter.add.circle(x, y, 9, {
      label: 'robot',
      friction: 0,
      frictionAir: 0,
      inertia: Infinity,
      // 로봇끼리는 서로 길을 막지 않는다.
      collisionFilter: { group: -1 },
    });
    this.visionGfx = scene.add.graphics().setDepth(1);
    this.noticeGfx = scene.add.graphics(); // 발각되기까지 차오르는 막대
    this.shadow = scene.add.ellipse(x, y, 46, 17, 0x000000, 0.5);
    this.sprite = scene.add.image(x, y, 'robot').setOrigin(0.5, 0.97).setScale(SCALE);
    this.walkTime = 0;
    this.walking = false;
    this.showBack = false;
  }

  get x() {
    return this.body.position.x;
  }

  get y() {
    return this.body.position.y;
  }

  get stunned() {
    return this.stunTimer > 0;
  }

  /** 섬광탄에 맞아 duration(ms) 동안 멈추고, 플레이어를 잊는다. */
  stun(duration) {
    this._setState(RobotState.PATROL);
    this.stunTimer = duration;
    this.stop();
    this.sprite.setTint(0x7dd3fc);
  }

  /** 순찰 경로를 바꾼다. 가장 가까운 지점부터 돈다. */
  setPatrol(points) {
    const dist = (p) => Math.hypot(p.x - this.x, p.y - this.y);
    this.patrolPoints = points;
    this.patrolIndex = points.reduce((best, p, i) => (dist(p) < dist(points[best]) ? i : best), 0);
    if (this.state === RobotState.PATROL) this.path = null;
  }

  /** 소리를 듣고 (x, y)로 달려가 살핀다. */
  investigate({ x, y }) {
    this.lastKnownPlayerPos = { x, y };
    this._setState(RobotState.ALERT);
  }

  canSeePlayer(player) {
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    if (Math.hypot(dx, dy) > this.level.visionRange) return false;
    const diff = Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - this.facingAngle);
    return Math.abs(diff) <= VISION_ANGLE / 2 && this.map.hasLineOfSight(this.x, this.y, player.x, player.y);
  }

  update(delta, player) {
    if (this.stunned) {
      this.stunTimer -= delta;
      this.stop();
      if (!this.stunned) this.sprite.clearTint();
      return;
    }

    const sees = this.canSeePlayer(player);
    if (this.state === RobotState.PATROL) {
      this.noticeTimer = Phaser.Math.Clamp(this.noticeTimer + (sees ? delta : -delta / 2), 0, this.level.detectTime);
      if (sees && this.noticeTimer < this.level.detectTime) {
        // 멈춰 서서 의심한다. 다 차기 전에 시야를 벗어나면 들키지 않는다.
        this.stop();
        return;
      }
    }

    if (sees) {
      if (this.state !== RobotState.CHASE) this._setState(RobotState.CHASE);
      this.lastKnownPlayerPos = { x: player.x, y: player.y };
    } else if (this.state === RobotState.CHASE) {
      this._setState(RobotState.ALERT);
    }

    if (this.state === RobotState.PATROL) {
      if (this._moveTo(this.patrolPoints[this.patrolIndex], PATROL_SPEED, delta)) {
        this.patrolIndex = (this.patrolIndex + 1) % this.patrolPoints.length;
        this.path = null;
      }
    } else if (this.state === RobotState.CHASE) {
      this.repathTimer += delta;
      if (this.repathTimer > REPATH_TIME) {
        this.repathTimer = 0;
        this.path = null;
      }
      this._moveTo(this.lastKnownPlayerPos, this.level.chaseSpeed, delta);
    } else if (this._moveTo(this.lastKnownPlayerPos, this.level.chaseSpeed, delta)) {
      this.searchTimer += delta;
      this.facingAngle = Phaser.Math.Angle.Wrap(this.facingAngle + Math.sin(this.searchTimer / 320) * 0.05);
      if (this.searchTimer > SEARCH_TIME) this._setState(RobotState.PATROL);
    }
  }

  _setState(state) {
    this.state = state;
    this.path = null;
    this.searchTimer = 0;
    this.noticeTimer = 0;
    this.repathTimer = 0;
  }

  /** 플레이어를 발견하기 직전인지 */
  get noticing() {
    return this.state === RobotState.PATROL && this.noticeTimer > 0;
  }

  stop() {
    this.walking = false;
    this.matter.body.setVelocity(this.body, { x: 0, y: 0 });
  }

  /** target까지 벽을 돌아 이동. 도착했거나 더 갈 수 없으면 true */
  _moveTo(target, speed, delta) {
    if (!this.path) this.path = this.map.findPath({ x: this.x, y: this.y }, target);
    while (this.path.length && Math.hypot(this.path[0].x - this.x, this.path[0].y - this.y) < 4) {
      this.path.shift();
    }
    if (!this.path.length) {
      this.stop();
      return true;
    }

    const angle = Math.atan2(this.path[0].y - this.y, this.path[0].x - this.x);
    const turnSpeed = this.state === RobotState.PATROL ? 0.003 : 0.008; // rad/ms
    this.facingAngle = Phaser.Math.Angle.RotateTo(this.facingAngle, angle, turnSpeed * delta);

    // 순찰 중에는 방향을 거의 돌린 뒤에 걷기 시작한다.
    const turning = Math.abs(Phaser.Math.Angle.Wrap(angle - this.facingAngle)) > 0.6;
    if (turning && this.state === RobotState.PATROL) {
      this.stop();
    } else {
      this.matter.body.setVelocity(this.body, { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed });
      this.walkTime += delta * speed;
      this.walking = true;
    }
    return false;
  }

  /** 물리 위치에 그림과 시야를 맞춘다. */
  syncSprite() {
    const lift = this.walking ? Math.abs(Math.sin(this.walkTime / 170)) : 0;
    // 위쪽으로 돌면 뒷모습. 거의 옆을 볼 때는 그림이 깜빡이지 않게 그대로 둔다.
    const up = -Math.sin(this.facingAngle);
    if (Math.abs(up) > 0.1) this.showBack = up > 0;
    const step = this.walking && lift < 0.7; // 몸이 낮을 때 발을 내디딘다.
    this.sprite
      .setTexture(`robot${this.showBack ? '_back' : ''}${step ? '_walk' : ''}`)
      .setPosition(this.x, this.y + 4 - lift * 2.5)
      .setDepth(this.y)
      .setFlipX(Math.cos(this.facingAngle) < 0);
    this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
    this._drawVision();
  }

  /** canSeePlayer와 같은 범위를 부채꼴로 그린다. 벽에 가려진 곳은 잘린다. */
  _drawVision() {
    if (this.stunned) {
      this.visionGfx.clear();
      this.noticeGfx.clear();
      return;
    }
    const color = this.noticing ? 0xfb923c : { PATROL: 0x60a5fa, ALERT: 0xfacc15, CHASE: 0xf87171 }[this.state];
    const points = [{ x: this.x, y: this.y }];
    const rays = 36;
    for (let i = 0; i <= rays; i++) {
      const angle = this.facingAngle - VISION_ANGLE / 2 + (VISION_ANGLE * i) / rays;
      const dist = this.map.castRay(this.x, this.y, angle, this.level.visionRange);
      points.push({ x: this.x + Math.cos(angle) * dist, y: this.y + Math.sin(angle) * dist });
    }
    this.visionGfx.clear().fillStyle(color, 0.28).fillPoints(points, true);
    this.visionGfx.lineStyle(1, color, 0.6).strokePoints(points, true, true);
    this.noticeGfx.clear();
    if (this.noticing) {
      const ratio = this.noticeTimer / this.level.detectTime;
      this.noticeGfx.setDepth(this.y + 0.5);
      this.noticeGfx.fillStyle(0x05060a, 0.85).fillRect(this.x - 21, this.y - 86, 42, 7);
      this.noticeGfx.fillStyle(0xfb923c, 1).fillRect(this.x - 20, this.y - 85, 40 * ratio, 5);
    }
  }

  destroy() {
    this.matter.world.remove(this.body);
    this.visionGfx.destroy();
    this.noticeGfx.destroy();
    this.shadow.destroy();
    this.sprite.destroy();
  }
}

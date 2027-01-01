import Phaser from 'phaser';
import { street } from '../world/StreetMap.js';
import { Robot, RobotState } from './Robot.js';

const ATTACK_RANGE = 150;

/** 전투 구간의 로봇. 플레이어에게 다가가(CHASE) 사거리 안에서 멈춰 쏜다(ATTACK). */
export class CombatRobot extends Robot {
  /**
   * @param {(x:number, y:number, angle:number) => void} onShoot
   * @param {() => boolean} canAttack - 지금 조준을 시작해도 되는지
   */
  constructor(scene, x, y, onShoot, canAttack) {
    super(scene, [{ x, y }], street);
    this.scene = scene;
    this.onShoot = onShoot;
    this.canAttack = canAttack;
    this.hp = this.level.robotHp;
    this.state = RobotState.CHASE;
    this.aimTimer = 0;
    this.aimAngle = 0;
    this.cooldown = this.level.cooldown / 2;
  }

  update(delta, player) {
    this.cooldown -= delta;

    if (this.state === RobotState.ATTACK) {
      this.stop();
      this.aimTimer += delta;
      if (this.aimTimer >= this.level.aimTime) {
        this.onShoot(this.x, this.y, this.aimAngle);
        this.cooldown = this.level.cooldown;
        this._setState(RobotState.CHASE);
      }
      return;
    }

    const dist = Math.hypot(player.x - this.x, player.y - this.y);
    if (dist < ATTACK_RANGE && this.map.hasLineOfSight(this.x, this.y, player.x, player.y)) {
      this.stop();
      this.facingAngle = Math.atan2(player.y - this.y, player.x - this.x);
      if (this.cooldown <= 0 && this.canAttack()) {
        this._setState(RobotState.ATTACK);
        this.aimTimer = 0;
        this.aimAngle = this.facingAngle;
      }
      return;
    }

    this.repathTimer += delta;
    if (this.repathTimer > 300) {
      this.repathTimer = 0;
      this.path = null;
    }
    this._moveTo(player, this.level.robotSpeed, delta);
  }

  /** 맞아서 부서지면 true */
  hit() {
    this.hp -= 1;
    this.sprite.setTint(0xff7777);
    this.scene.time.delayedCall(80, () => this.sprite.active && this.sprite.clearTint());
    return this.hp <= 0;
  }

  /** 시야 대신 조준선과 체력을 그린다. */
  _drawVision() {
    const g = this.visionGfx.clear().setDepth(this.y + 0.5);
    if (this.state === RobotState.ATTACK) {
      const eyeY = this.y - 22;
      const progress = this.aimTimer / this.level.aimTime;
      g.lineStyle(1 + progress * 2, 0xf87171, 0.3 + progress * 0.6);
      g.lineBetween(this.x, eyeY, this.x + Math.cos(this.aimAngle) * 230, eyeY + Math.sin(this.aimAngle) * 230);
    }
    if (this.hp < this.level.robotHp) {
      g.fillStyle(0x05060a, 0.8).fillRect(this.x - 17, this.y - 82, 34, 5);
      g.fillStyle(0xf87171, 1).fillRect(this.x - 16, this.y - 81, 32 * Phaser.Math.Clamp(this.hp / this.level.robotHp, 0, 1), 3);
    }
  }
}

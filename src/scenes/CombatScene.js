import Phaser from 'phaser';
import { playMusic, preloadMusic, sfx } from '../audio.js';
import { getDifficulty } from '../difficulty.js';
import { CombatRobot } from '../entities/CombatRobot.js';
import { Facility } from '../entities/Facility.js';
import { Player } from '../entities/Player.js';
import { RobotState } from '../entities/Robot.js';
import { addCaught, addPlayTime, checkpoint } from '../progress.js';
import { OVERLAY_DEPTH, addText, blink, showGameOver } from '../ui.js';
import {
  COMBAT_START, FACILITIES, FIRST_ROBOTS, REINFORCEMENTS, SHELTER, WEAPON, street,
} from '../world/StreetMap.js';
import { buildPlace, createMoveKeys, readMove } from '../world/place.js';
import { enablePause } from './PauseScene.js';

const INVINCIBLE_TIME = 900; // 맞은 뒤 무적 시간(ms)
const FIRE_INTERVAL = 240;
const SHOT_HEIGHT = 22; // 총알은 바닥이 아니라 이 높이에 그린다.
const AUTO_AIM_RANGE = 260;
const PLAYER_SHOT = { speed: 7, range: 340, color: 0x67e8f9 }; // speed: 1/60초당 px
// 무기를 발견했을 때의 대사. 평범한 학생이 총을 쏠 수 있는 이유와 시설을 부수는 이유를 설명한다.
const WEAPON_DIALOGUE = [
  ['나', '쓰러진 로봇이 아직 총을 쥐고 있다.\n총은 쏴 본 적도 없는데…'],
  ['로봇의 총', '"사용자 확인 불가. 자동 조준을 시작합니다."'],
  ['나', '조준은 총이 알아서 한다.\n나는 방아쇠만 당기면 된다.'],
  ['나', '감시탑과 전광판이 내 위치를 퍼뜨리고 대피로를 잠갔다.\n저것들을 부숴야 나갈 수 있다.'],
];
const ROBOT_SHOT = { range: 260, color: 0xf87171 }; // 속도는 난이도에서 정한다.

// 전투 구간: 탈출구가 막혀 무기를 줍고 로봇과 시설을 부순다.
// 그 뒤 대피로가 열릴 때까지 몰려오는 로봇을 버티고 대피로로 탈출한다.
export class CombatScene extends Phaser.Scene {
  constructor() {
    super('CombatScene');
  }

  /** @param {{holdoutKills?: number}} data - 있으면 버티기 전투부터 시작한다. 그때까지 부순 로봇 수 */
  create({ holdoutKills } = {}) {
    const resuming = holdoutKills !== undefined;
    checkpoint('CombatScene', resuming ? { holdoutKills } : {});
    this.finished = false;
    this.armed = false;
    this.talking = false;
    this.shelterOpen = false;
    this.messageTimer = null;
    this.level = getDifficulty();
    this.robotShot = { ...ROBOT_SHOT, speed: this.level.shotSpeed };
    this.hp = this.level.playerHp;
    this.invincible = 0;
    this.fireTimer = 0;
    this.kills = holdoutKills ?? 0;
    this.holding = false; // 버티기 전투 중인지
    this.holdLeft = 0;
    this.holdSeconds = null;
    this.spawnTimer = 0;
    this.robots = [];
    this.shots = [];

    playMusic(resuming ? 'battle' : 'stealth'); // 전투곡은 총을 줍는 순간 시작한다.
    preloadMusic('battle');

    this._createTextures();
    buildPlace(this, street, 'stage_bg');
    this.facilities = FACILITIES.map((data) => new Facility(this, data));
    this.robotTotal = FIRST_ROBOTS.length + FACILITIES.length;

    this.player = new Player(this, COMBAT_START.x, COMBAT_START.y);
    this.player.face(Math.PI * 0.75);
    // 총의 원래 주인인 쓰러진 로봇
    const wreck = { x: WEAPON.x - 8, y: WEAPON.y + 24 };
    this.add.ellipse(wreck.x, wreck.y + 14, 84, 26, 0x000000, 0.5).setDepth(1);
    this.add.image(wreck.x, wreck.y, 'robot').setScale(0.37).setRotation(1.25).setTint(0xb8c0cc).setDepth(1);
    this.add
      .particles(wreck.x + 18, wreck.y - 6, 'spark', {
        speed: { min: 15, max: 60 },
        scale: { start: 0.6, end: 0 },
        tint: [0xfde047, 0x67e8f9],
        lifespan: 350,
        frequency: 160,
        blendMode: 'ADD',
      })
      .setDepth(2);
    this.gun = this.add.image(WEAPON.x, WEAPON.y, 'gun').setScale(1.4).setDepth(2);
    this.gunHint = addText(this, WEAPON.x, WEAPON.y - 24, '로봇의 총 ▼', 14, '#67e8f9').setDepth(OVERLAY_DEPTH - 1);
    blink(this, this.gunHint);

    this.shotGfx = this.add.graphics().setDepth(OVERLAY_DEPTH - 2);
    this.sparks = this.add
      .particles(0, 0, 'spark', {
        speed: { min: 30, max: 170 },
        scale: { start: 1.3, end: 0 },
        tint: [0xffffff, 0xfde047, 0xfb923c],
        lifespan: 420,
        blendMode: 'ADD',
        emitting: false,
      })
      .setDepth(OVERLAY_DEPTH - 2);

    this.keys = createMoveKeys(this);
    this.fireKey = this.input.keyboard.addKey('SPACE');

    this.hud = this.add.graphics().setDepth(OVERLAY_DEPTH);
    this.goalText = addText(this, 14, 12, '', 16).setOrigin(0).setDepth(OVERLAY_DEPTH);
    this.message = addText(this, this.scale.width / 2, 500, '', 18).setDepth(OVERLAY_DEPTH);
    if (resuming) {
      this.facilities.forEach((facility) => facility.destroyNow());
      this._arm();
      this._startHoldout();
    } else {
      this._say('탈출구가 눈앞에서 다시 닫혔다. 저기 쓰러진 로봇은…?', 0);
    }
    this._drawHud();
    enablePause(this);
    this.cameras.main.fadeIn(400);
  }

  /** 그림 파일이 없는 무기와 불꽃은 코드로 그린다. */
  _createTextures() {
    if (this.textures.exists('gun')) return;
    const g = this.make.graphics({ add: false });
    g.fillStyle(0x0b0d14).fillRect(0, 2, 26, 7).fillRect(4, 8, 6, 6).fillRect(13, 8, 4, 5);
    g.fillStyle(0x64748b).fillRect(1, 3, 17, 4).fillRect(5, 8, 4, 5);
    g.fillStyle(0x67e8f9).fillRect(18, 4, 7, 2).fillRect(8, 4, 5, 2);
    g.generateTexture('gun', 26, 14);
    g.clear().fillStyle(0xffffff, 0.4).fillCircle(6, 6, 6).fillStyle(0xffffff).fillCircle(6, 6, 3);
    g.generateTexture('spark', 12, 12);
    g.destroy();
  }

  update(time, delta) {
    if (this.finished || this.talking) return;

    addPlayTime(delta);
    this.invincible = Math.max(0, this.invincible - delta);
    this.fireTimer -= delta;
    this.player.move(...readMove(this.keys), delta);

    if (!this.armed) {
      if (Math.hypot(this.player.x - WEAPON.x, this.player.y - WEAPON.y) < 24) this._startDialogue();
    } else {
      this._handleFire();
    }

    for (const robot of this.robots) {
      robot.update(delta, this.player);
      robot.syncSprite();
      if (Math.hypot(robot.x - this.player.x, robot.y - this.player.y) < 21) this._hurtPlayer();
    }
    this._updateShots(delta / (1000 / 60));
    if (this.finished) return;
    if (this.holding) this._updateHoldout(delta);

    this.player.syncSprite();
    this.player.sprite.setAlpha(this.invincible > 0 && Math.floor(this.invincible / 90) % 2 ? 0.35 : 1);
    if (this.armed) this._holdGun();

    if (this.shelterOpen && Math.hypot(this.player.x - SHELTER.x, this.player.y - SHELTER.y) < 24) this._onEscape();
  }

  /** 게임을 멈춘 채 대사를 보여주고, 끝나면 무기를 든다. */
  _startDialogue() {
    this.talking = true;
    this.player.move(0, 0, 0);
    this.player.syncSprite();
    this._say('', 0);

    const { width, height } = this.scale;
    const panel = this.add.rectangle(0, height - 140, width, 140, 0x05060a, 0.88).setOrigin(0);
    const speaker = addText(this, width / 2, height - 116, '', 15);
    const line = addText(this, width / 2, height - 72, '', 21, '#ffffff', { lineSpacing: 6 });
    const hint = addText(this, width / 2, height - 20, '[ 스페이스바 또는 클릭 ]', 13, '#4ade80');
    const parts = [panel, speaker, line, hint];
    parts.forEach((part) => part.setDepth(OVERLAY_DEPTH));

    let index = -1;
    const next = () => {
      index += 1;
      if (index < WEAPON_DIALOGUE.length) {
        const [name, text] = WEAPON_DIALOGUE[index];
        speaker.setText(name).setColor(name === '나' ? '#cbd5e1' : '#67e8f9');
        line.setText(text);
        return;
      }
      this.input.keyboard.off('keydown-SPACE', onKey);
      this.input.off('pointerdown', next);
      parts.forEach((part) => part.destroy());
      this.talking = false;
      this._pickUpWeapon();
    };
    const onKey = (event) => event.repeat || next();
    this.input.keyboard.on('keydown-SPACE', onKey);
    this.input.on('pointerdown', next);
    next();
  }

  _arm() {
    this.armed = true;
    this.fireTimer = 300;
    this.gunHint.destroy();
    this.gun.setScale(1);
  }

  _pickUpWeapon() {
    this._arm();
    this.facilities.forEach((facility) => facility.showMarker());
    FIRST_ROBOTS.forEach(({ x, y }) => this._spawnRobot(x, y));
    sfx.alarm();
    playMusic('battle');
    this.cameras.main.flash(250, 120, 20, 20);
    this._say('발사: 마우스 클릭으로 조준, 스페이스바는 자동 조준', 6000);
    this._drawHud();
  }

  _spawnRobot(x, y) {
    const onShoot = (sx, sy, angle) => this._shoot(this.robotShot, sx, sy, angle);
    const canAttack = () => this.robots.filter((r) => r.state === RobotState.ATTACK).length < this.level.maxAttackers;
    this.robots.push(new CombatRobot(this, x, y, onShoot, canAttack));
    this.sparks.explode(14, x, y - 30);
  }

  _holdGun() {
    const angle = this.player.facingAngle;
    const behind = Math.sin(angle) < -0.3;
    this.gun
      .setPosition(this.player.x + Math.cos(angle) * 9, this.player.y - SHOT_HEIGHT + Math.sin(angle) * 4)
      .setRotation(angle)
      .setFlipY(Math.cos(angle) < 0)
      .setDepth(this.player.y + (behind ? -0.2 : 0.2));
  }

  // --- 발사 ---
  _handleFire() {
    const pointer = this.input.activePointer;
    const clicking = pointer.isDown;
    if (!clicking && !this.fireKey.isDown) return;

    const target = clicking ? this._pointerTarget(pointer) : this._autoTarget();
    const angle = target
      ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
      : this.player.facingAngle;
    this.player.face(angle);
    if (this.fireTimer > 0) return;
    this.fireTimer = FIRE_INTERVAL;
    this._shoot(PLAYER_SHOT, this.player.x, this.player.y, angle);
  }

  /** 로봇 몸통이나 시설 그림을 클릭해도 바닥 위치로 바꿔 정확히 맞게 한다. */
  _pointerTarget({ worldX, worldY }) {
    const robot = this.robots.find((r) => r.sprite.getBounds().contains(worldX, worldY));
    const facility = this.facilities.find((f) => !f.destroyed && f.view.contains(worldX, worldY));
    return robot ?? facility ?? { x: worldX, y: worldY + SHOT_HEIGHT };
  }

  /** 막히지 않은 가장 가까운 로봇, 없으면 시설 */
  _autoTarget() {
    const nearest = (list) => {
      let best = null;
      let bestDist = AUTO_AIM_RANGE;
      for (const t of list) {
        const dist = Math.hypot(t.x - this.player.x, t.y - this.player.y);
        if (dist < bestDist && street.hasLineOfSight(this.player.x, this.player.y, t.x, t.y)) [best, bestDist] = [t, dist];
      }
      return best;
    };
    return nearest(this.robots) ?? nearest(this.facilities.filter((f) => !f.destroyed));
  }

  _shoot(type, x, y, angle) {
    if (type === PLAYER_SHOT) sfx.playerShot();
    else sfx.robotShot();
    // 벽까지의 거리를 미리 구해 두면 빠른 총알도 벽을 뚫지 않는다.
    this.shots.push({ type, x, y, angle, left: street.castRay(x, y, angle, type.range) });
  }

  _updateShots(steps) {
    const g = this.shotGfx.clear();
    this.shots = this.shots.filter((shot) => {
      const move = Math.min(shot.type.speed * steps, shot.left);
      shot.x += Math.cos(shot.angle) * move;
      shot.y += Math.sin(shot.angle) * move;
      shot.left -= move;
      if (this._hitTest(shot) || shot.left <= 0) {
        this.sparks.explode(5, shot.x, shot.y - SHOT_HEIGHT);
        return false;
      }
      const tx = shot.x - Math.cos(shot.angle) * 12;
      const ty = shot.y - Math.sin(shot.angle) * 12;
      g.lineStyle(7, shot.type.color, 0.3).lineBetween(tx, ty - SHOT_HEIGHT, shot.x, shot.y - SHOT_HEIGHT);
      g.lineStyle(3, shot.type.color, 1).lineBetween(tx, ty - SHOT_HEIGHT, shot.x, shot.y - SHOT_HEIGHT);
      return true;
    });
  }

  _hitTest(shot) {
    const near = (target, radius) => Math.hypot(target.x - shot.x, target.y - shot.y) < radius;

    if (shot.type === this.robotShot) {
      if (!near(this.player, 13)) return false;
      this._hurtPlayer();
      return true;
    }
    const robot = this.robots.find((r) => near(r, 17));
    if (robot) {
      if (robot.hit()) this._destroyRobot(robot);
      return true;
    }
    const facility = this.facilities.find((f) => !f.destroyed && near(f, 16));
    if (facility) {
      if (facility.hit()) this._onFacilityDestroyed(facility);
      return true;
    }
    return false;
  }

  _explode(x, y, size) {
    this.sparks.explode(size, x, y);
    this.cameras.main.shake(180, size / 9000);
    const blast = this.add.circle(x, y, 10, 0xfde68a, 0.8).setDepth(OVERLAY_DEPTH - 2);
    this.tweens.add({ targets: blast, scale: size / 9, alpha: 0, duration: 320, onComplete: () => blast.destroy() });
  }

  _destroyRobot(robot) {
    this.robots = this.robots.filter((r) => r !== robot);
    this._explode(robot.x, robot.y - 30, 34);
    sfx.explosion();
    this.add.ellipse(robot.x, robot.y, 44, 18, 0x05060a, 0.6).setDepth(1);
    robot.destroy();
    this.kills += 1;
    this._checkGoal();
  }

  _onFacilityDestroyed(facility) {
    this._explode(facility.view.centerX, facility.view.centerY, 60);
    this._explode(facility.x, facility.y, 30);
    sfx.explosion(true);
    const [spawn] = this._farSpawns();
    this._spawnRobot(spawn.x, spawn.y);
    const healed = Math.min(this.level.healPerFacility, this.level.playerHp - this.hp);
    this.hp += healed;
    this._say(`${facility.data.name} 파괴! ${healed ? `체력 +${healed}. ` : ''}로봇이 더 몰려온다.`, 2500);
    this._checkGoal();
  }

  _checkGoal() {
    this._drawHud();
    if (this.holding || this.shelterOpen) return;
    if (this.kills < this.robotTotal || this.facilities.some((f) => !f.destroyed)) return;
    this._startHoldout();
  }

  // --- 버티기 전투: 대피로가 천천히 열리는 동안 로봇이 계속 몰려온다. ---
  _startHoldout() {
    this.holding = true;
    this.holdoutStartKills = this.kills;
    checkpoint('CombatScene', { holdoutKills: this.kills });
    this.holdLeft = this.level.holdTime;
    this.spawnTimer = 2500; // 첫 로봇이 오기 전에 숨 돌릴 시간
    this.hp = Math.min(this.level.playerHp, this.hp + this.level.holdHeal);
    this.shelterGlow = this.add.ellipse(SHELTER.x, SHELTER.y, 54, 24, 0xfacc15, 0.25).setStrokeStyle(2, 0xfacc15).setDepth(1);
    this.shelterLabel = addText(this, SHELTER.x, SHELTER.y - 84, '', 14, '#facc15').setDepth(OVERLAY_DEPTH - 1);
    blink(this, this.shelterGlow);
    sfx.alarm();
    this._say('대피로가 천천히 열린다. 열릴 때까지 버텨라!', 5000);
    this._updateHoldText();
  }

  _updateHoldout(delta) {
    this.holdLeft -= delta;
    if (this.holdLeft <= 0) {
      this._openShelter();
      return;
    }
    this._updateHoldText();

    this.spawnTimer -= delta;
    if (this.spawnTimer > 0 || this.robots.length >= this.level.holdRobots) return;
    this.spawnTimer = this.level.holdSpawn;
    // 플레이어에게서 먼 두 곳 중 하나를 골라 매번 같은 곳에서 나오지 않게 한다.
    const spawn = Phaser.Math.RND.pick(this._farSpawns().slice(0, 2));
    this._spawnRobot(spawn.x, spawn.y);
  }

  _updateHoldText() {
    const seconds = Math.ceil(this.holdLeft / 1000);
    if (seconds === this.holdSeconds) return;
    this.holdSeconds = seconds;
    this.shelterLabel.setText(`여는 중 ${Math.round((1 - this.holdLeft / this.level.holdTime) * 100)}%`);
    this._drawHud();
  }

  _openShelter() {
    this.holding = false;
    this.shelterOpen = true;
    this.shelterGlow.setFillStyle(0x4ade80, 0.4).setStrokeStyle(2, 0x4ade80);
    this.shelterLabel.setText('대피로 ▼').setColor('#4ade80');
    sfx.terminal();
    this._drawHud();
    this._say('대피로가 열렸다. 초록빛 입구로 뛰어라!', 0);
  }

  /** 로봇이 나타날 자리. 플레이어에게서 먼 순서 */
  _farSpawns() {
    const far = (p) => Math.hypot(p.x - this.player.x, p.y - this.player.y);
    return [...REINFORCEMENTS].sort((a, b) => far(b) - far(a));
  }

  _hurtPlayer() {
    if (this.invincible > 0 || this.finished) return;
    this.hp -= 1;
    this.invincible = INVINCIBLE_TIME;
    this.cameras.main.shake(120, 0.006);
    this._drawHud();
    if (this.hp > 0) return;
    this._stopAll();
    addCaught();
    const tip = '빨간 조준선이 보이면 옆으로 움직이세요. 바리케이드는 총알을 막아 줍니다.';
    // 버티기 전투에서 쓰러지면 그 구간부터 다시 한다.
    const inHoldout = this.holding || this.shelterOpen;
    showGameOver(this, '쓰러졌습니다', tip, inHoldout ? { holdoutKills: this.holdoutStartKills } : {});
  }

  _stopAll() {
    this.finished = true;
    this.player.move(0, 0, 0);
    this.robots.forEach((robot) => robot.stop());
  }

  _onEscape() {
    this._stopAll();
    const facilities = this.facilities.length;
    this.cameras.main.fadeOut(600);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('StoryScene', { name: 'subway', nextData: { damage: { robots: this.kills, facilities } } });
    });
  }

  /** duration이 0이면 다음 메시지까지 계속 보인다. */
  _say(text, duration) {
    this.messageTimer?.remove();
    this.message.setText(text);
    this.messageTimer = duration ? this.time.delayedCall(duration, () => this.message.setText('')) : null;
  }

  _drawHud() {
    const broken = this.facilities.filter((f) => f.destroyed).length;
    this.goalText.setText(
      !this.armed
        ? '목표: 쓰러진 로봇 살펴보기'
        : this.shelterOpen
          ? '목표: 대피로로 탈출하기'
          : this.holding
            ? `목표: 대피로가 열릴 때까지 버티기 (${this.holdSeconds}초)`
            : `목표: 로봇 ${this.kills}/${this.robotTotal}  시설 ${broken}/${this.facilities.length} 파괴`,
    );
    this.hud.clear();
    for (let i = 0; i < this.level.playerHp; i++) {
      this.hud.fillStyle(0x05060a, 0.8).fillRect(14 + i * 24, 38, 21, 11);
      this.hud.fillStyle(i < this.hp ? 0x4ade80 : 0x374151, 1).fillRect(16 + i * 24, 40, 17, 7);
    }
  }
}

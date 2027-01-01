import Phaser from 'phaser';
import { sfx } from '../audio.js';
import { getDifficulty } from '../difficulty.js';
import { Player } from '../entities/Player.js';
import { Robot, RobotState } from '../entities/Robot.js';
import { addCaught, addPlayTime } from '../progress.js';
import { showGameOver } from '../ui.js';
import { buildPlace, createMoveKeys, readMove } from '../world/place.js';
import { enablePause } from './PauseScene.js';

const CATCH_DISTANCE = 20; // 두 몸이 닿는 거리
export const STUN_TIME = 3500;

/** 숨어서 이동하는 구간(거리, 지하철역)의 공통 동작: 이동, 로봇, 발각과 붙잡힘, 섬광탄 */
export class SneakScene extends Phaser.Scene {
  /**
   * @param {import('../world/NavMap.js').NavMap} map
   * @param {string} background - 배경 그림 이름
   * @param {{x:number, y:number}} start
   * @param {{x:number, y:number}[][]} patrols - 로봇마다 하나씩의 순찰 경로
   */
  setup({ map, background, start, patrols }) {
    this.finished = false;
    this.status = null;
    this.goal = '';
    this.firstMessage = null;
    this.level = getDifficulty();
    this.flares = this.level.flares;

    this.map = map;
    this.gateBody = buildPlace(this, map, background);
    this.player = new Player(this, start.x, start.y);
    this.robots = patrols.map((points) => new Robot(this, points, map));
    this.keys = createMoveKeys(this);
    this.scene.launch('UIScene', { from: this.scene.key });
    enablePause(this);
  }

  /** 붙잡혔을 때의 도움말과, 다시 시도할 때 넘길 진행 상황. 구간마다 다르다. */
  retryInfo() {
    return { tip: '', data: {} };
  }

  /** 화면 왼쪽 위에 보일 소지품 */
  get items() {
    return this.flares ? `섬광탄 ${this.flares}개 (붙잡히면 자동 사용)` : '';
  }

  setGoal(text) {
    this.goal = text;
    this.events.emit('goal', text);
  }

  /** 화면 아래에 안내를 띄운다. UIScene이 아직 없으면 켜질 때 보여준다. */
  say(text, color, duration) {
    this.firstMessage = [text, color, duration];
    this.events.emit('say', text, color, duration);
  }

  /** 플레이어와 로봇을 움직인다. 이번 프레임에 이동 키를 누르고 있으면 true */
  updateSneak(delta) {
    addPlayTime(delta);
    const [dx, dy] = readMove(this.keys);
    this.player.move(dx, dy, delta);
    this.player.syncSprite();

    for (const robot of this.robots) {
      robot.update(delta, this.player);
      robot.syncSprite();
    }

    // 충돌 이벤트는 닿는 순간에만 오므로, 기절이 풀린 뒤에도 잡을 수 있게 거리를 매번 확인한다.
    const catcher = this.robots.find(
      (r) => !r.stunned && Math.hypot(r.x - this.player.x, r.y - this.player.y) < CATCH_DISTANCE,
    );
    if (catcher) {
      if (this.flares === 0) this._onCaught();
      else this._useFlare();
    }
    if (!this.finished) this._updateStatus();
    return dx !== 0 || dy !== 0;
  }

  _updateStatus() {
    const inState = (state) => this.robots.some((robot) => robot.state === state);
    let status = 'safe';
    if (inState(RobotState.CHASE)) status = 'discovered';
    else if (inState(RobotState.ALERT)) status = 'searching';
    else if (this.robots.some((robot) => robot.noticing)) status = 'noticed';
    if (status === this.status) return;
    if (status === 'discovered') sfx.alarm();
    this.status = status;
    this.events.emit('status', status);
  }

  /** 구조대 장비의 섬광탄이 터져 가까운 로봇들을 멈춘다. */
  _useFlare() {
    this.flares -= 1;
    for (const robot of this.robots) {
      if (Math.hypot(robot.x - this.player.x, robot.y - this.player.y) < 160) robot.stun(STUN_TIME);
    }
    sfx.explosion();
    this.cameras.main.flash(350, 220, 240, 255);
    this.events.emit('items', this.items);
    this.say('섬광탄이 터졌다! 로봇이 멈춘 사이 도망치세요', '#7dd3fc', 2500);
  }

  _freeze() {
    this.finished = true;
    this.player.move(0, 0, 0);
    this.robots.forEach((robot) => robot.stop());
    this.scene.stop('UIScene');
  }

  _onCaught() {
    this._freeze();
    addCaught();
    const { tip, data } = this.retryInfo();
    showGameOver(this, '붙잡혔습니다', tip, data);
  }

  /** 화면을 어둡게 하고 다음 씬으로 넘어간다. */
  leaveTo(sceneKey, data) {
    this._freeze();
    this.cameras.main.fadeOut(600);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(sceneKey, data));
  }
}

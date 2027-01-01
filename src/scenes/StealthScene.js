import { playMusic, preloadMusic, sfx } from '../audio.js';
import { getDifficulty } from '../difficulty.js';
import { Terminal } from '../entities/Terminal.js';
import { checkpoint } from '../progress.js';
import { OVERLAY_DEPTH, addText, blink } from '../ui.js';
import { EXIT, PATROLS, PLAYER_START, TERMINALS, street } from '../world/StreetMap.js';
import { SneakScene } from './SneakScene.js';

const EXIT_RANGE = 22;

// 은신 구간: 로봇 시야를 피해 단말기 3개를 켜고 탈출구까지 이동.
// 로봇에게 닿으면 실패(켠 단말기는 유지), 열린 탈출구에 도달하면 CombatScene으로 전환.
export class StealthScene extends SneakScene {
  constructor() {
    super('StealthScene');
  }

  /** @param {{activated?: number}} data - 이미 켠 단말기 수 (다시 시도할 때) */
  create({ activated = 0 } = {}) {
    playMusic('stealth');
    preloadMusic('battle');

    checkpoint('StealthScene', { activated });

    const level = getDifficulty();
    this.activated = activated;
    this.patrolIds = level.patrols;
    this.setup({
      map: street,
      background: 'stage_bg',
      start: PLAYER_START,
      patrols: this.patrolIds.map((id) => PATROLS[id][activated]),
    });

    this.terminals = TERMINALS.map((data) => new Terminal(this, data, level));
    this.terminals.slice(0, activated).forEach((terminal) => terminal.activate());
    this.terminals[activated]?.highlight();

    this.exitGlow = this.add.ellipse(EXIT.x, EXIT.y, EXIT.w, EXIT.h).setDepth(1);
    blink(this, this.exitGlow);
    this.exitLabel = addText(this, EXIT.x, EXIT.y - 34, '', 14).setDepth(OVERLAY_DEPTH - 1);

    this._refreshGoal();
    if (activated === 0) this.say('노랗게 빛나는 단말기로 가서 앞에 가만히 서 있으세요', '#facc15', 7000);
  }

  get exitOpen() {
    return this.activated === this.terminals.length;
  }

  _refreshGoal() {
    const color = this.exitOpen ? 0x4ade80 : 0xf87171;
    this.exitGlow.setFillStyle(color, 0.35).setStrokeStyle(2, color);
    this.exitLabel.setText(this.exitOpen ? '탈출구 ▼' : '탈출구 (잠김)').setColor(this.exitOpen ? '#4ade80' : '#f87171');
    this.setGoal(this.exitOpen ? '목표: 탈출구에 도달하기' : `목표: 단말기 켜기 ${this.activated}/${this.terminals.length}`);
  }

  _onTerminal() {
    sfx.terminal();
    this.activated += 1;
    checkpoint('StealthScene', { activated: this.activated });
    this.terminals[this.activated]?.highlight();
    this.robots.forEach((robot, i) => robot.setPatrol(PATROLS[this.patrolIds[i]][this.activated]));
    this._refreshGoal();
    if (this.exitOpen) this.say('탈출구가 열렸다! 오른쪽 위로!', '#4ade80', 5000);
    else this.say('단말기가 켜졌다! 다음 단말기로. 로봇들의 순찰 경로도 바뀐다', '#facc15', 3500);
  }

  update(time, delta) {
    if (this.finished) return;
    const moving = this.updateSneak(delta);
    if (this.finished) return;

    if (this.terminals[this.activated]?.update(delta, this.player, moving)) this._onTerminal();
    if (this.exitOpen && Math.hypot(this.player.x - EXIT.x, this.player.y - EXIT.y) < EXIT_RANGE) {
      this.leaveTo('CombatScene', {});
    }
  }

  retryInfo() {
    const tip = this.activated
      ? `켜 둔 단말기 ${this.activated}개는 그대로 유지됩니다.`
      : '바리케이드 뒤에서 기다렸다가 로봇이 등을 돌리면 지나가세요.';
    return { tip, data: { activated: this.activated } };
  }
}

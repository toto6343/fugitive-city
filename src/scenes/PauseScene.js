import Phaser from 'phaser';
import { isMuted, toggleMute } from '../audio.js';
import { saveRun } from '../progress.js';
import { OVERLAY_DEPTH, addButton, addText } from '../ui.js';
import { addVolumeControls } from '../volumeControls.js';

/**
 * 플레이 씬에 일시정지를 붙인다. ESC나 P를 누르거나 창을 벗어나면 멈춘다.
 * 씬의 finished가 true이면(게임오버, 탈출 연출) 멈추지 않는다.
 */
export function enablePause(scene) {
  const pause = () => {
    if (scene.finished || !scene.scene.isActive()) return;
    scene.scene.pause();
    scene.scene.launch('PauseScene', { from: scene.scene.key });
  };
  scene.input.keyboard.on('keydown-ESC', pause);
  scene.input.keyboard.on('keydown-P', pause);
  scene.game.events.on(Phaser.Core.Events.BLUR, pause);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.game.events.off(Phaser.Core.Events.BLUR, pause));
  // 멈춘 동안 뗀 키가 계속 눌린 것으로 남지 않게 한다.
  const resetKeys = () => scene.input.keyboard.resetKeys();
  scene.events.on(Phaser.Scenes.Events.RESUME, resetKeys);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.RESUME, resetKeys));

  addText(scene, scene.scale.width - 14, 20, 'ESC 일시정지', 14, '#cbd5e1').setOrigin(1, 0.5).setDepth(OVERLAY_DEPTH);
}

export class PauseScene extends Phaser.Scene {
  constructor() {
    super('PauseScene');
  }

  /** @param {{from: string}} data - 멈춰 둔 씬의 이름 */
  create({ from }) {
    const { width, height } = this.scale;
    this.from = from;
    this.closing = false;

    this.add.rectangle(0, 0, width, height, 0x05060a, 0.75).setOrigin(0);
    addText(this, width / 2, 84, '일시정지', 52);
    this._button(160, '계속하기 (ESC)', () => this._resume());
    this._button(205, '처음 화면으로 (Q)', () => this._quit());
    const muteLabel = () => `소리: ${isMuted() ? '꺼짐' : '켜짐'} (M)`;
    const mute = this._button(250, muteLabel(), () => toggleMute(this.game));
    const refresh = () => mute.setText(muteLabel());
    this.game.events.on('mute-changed', refresh);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off('mute-changed', refresh));
    addVolumeControls(this, 315);
    addText(
      this, width / 2, height - 92,
      '이동: 방향키 또는 WASD\n전투 발사: 마우스 클릭 조준 / 스페이스바 자동 조준\n지하철역: 스페이스바 또는 클릭으로 가까운 로봇 멈추기', 14, '#94a3b8',
    );

    for (const key of ['ESC', 'P']) this.input.keyboard.on(`keydown-${key}`, (event) => event.repeat || this._resume());
    this.input.keyboard.on('keydown-Q', () => this._quit());
  }

  _button(y, text, onClick) {
    return addButton(this, this.scale.width / 2, y, text, 24, '#4ade80', onClick);
  }

  _close(action) {
    if (this.closing) return;
    this.closing = true;
    // 같은 키 입력이 돌아간 씬에도 전달되어 다시 멈추는 것을 막는다.
    this.time.delayedCall(50, action);
  }

  _resume() {
    this._close(() => {
      this.scene.resume(this.from);
      this.scene.stop();
    });
  }

  _quit() {
    saveRun(); // 타이틀에서 이어할 수 있다.
    this._close(() => {
      this.scene.stop(this.from);
      this.scene.stop('UIScene');
      this.scene.start('TitleScene');
    });
  }
}

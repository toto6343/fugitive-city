/** 캐릭터 depth(발의 y좌표)보다 항상 위에 그릴 때 쓴다. */
export const OVERLAY_DEPTH = 1000;

const FONT = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

/** 한글이 표시되는 텍스트. 별도 폰트 파일 없이 시스템 폰트를 쓴다. */
export function addText(scene, x, y, text, size, color = '#ffffff', style = {}) {
  return scene.add
    .text(x, y, text, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color,
      stroke: '#05060a',
      strokeThickness: Math.max(2, size / 8),
      align: 'center',
      resolution: 2,
      ...style,
    })
    .setOrigin(0.5);
}

/** 스페이스바 또는 클릭/터치로 한 번만 실행. delay(ms) 동안은 입력을 무시한다. */
export function onConfirm(scene, callback, delay = 0) {
  if (delay) {
    scene.time.delayedCall(delay, () => onConfirm(scene, callback));
    return;
  }
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    callback();
  };
  scene.input.keyboard.once('keydown-SPACE', run);
  scene.input.once('pointerdown', run);
}

/** 누르면 실행되는 글자. 씬 전체의 '클릭으로 시작'은 함께 실행되지 않는다. */
export function addButton(scene, x, y, text, size, color, onClick) {
  const button = addText(scene, x, y, text, size, color).setInteractive({ useHandCursor: true });
  button.on('pointerover', () => button.setColor('#ffffff'));
  button.on('pointerout', () => button.setColor(color));
  button.on('pointerdown', (pointer, localX, localY, event) => event.stopPropagation());
  // 누를 때가 아니라 뗄 때 반응해야 돌아가자마자 총이 나가지 않는다.
  button.on('pointerup', onClick);
  return button;
}

export function blink(scene, target) {
  scene.tweens.add({ targets: target, alpha: 0.35, duration: 700, ease: 'Cubic.easeInOut', yoyo: true, repeat: -1 });
}

/** @param {object} retryData - 다시 시도할 때 씬에 넘길 진행 상황 */
export function showGameOver(scene, title, tip, retryData) {
  const { width, height } = scene.scale;
  scene.cameras.main.shake(200, 0.008);
  scene.add.rectangle(0, 0, width, height, 0x000000, 0.7).setOrigin(0).setDepth(OVERLAY_DEPTH + 1);
  addText(scene, width / 2, height / 2 - 30, title, 56, '#f87171').setDepth(OVERLAY_DEPTH + 1);
  const retry = addText(scene, width / 2, height / 2 + 40, '[ 스페이스바 또는 클릭으로 다시 시도 ]', 20);
  blink(scene, retry.setDepth(OVERLAY_DEPTH + 1));
  addText(scene, width / 2, height / 2 + 90, `도움말: ${tip}`, 15, '#cbd5e1').setDepth(OVERLAY_DEPTH + 1);
  // 전투 중 누르던 발사 버튼으로 바로 넘어가지 않게 잠시 기다린다.
  onConfirm(scene, () => scene.scene.restart(retryData), 500);
}

const MOVE_KEYS = 'W,A,S,D,UP,LEFT,DOWN,RIGHT';

/** 배경, 보이지 않는 벽, 바리케이드를 만든다. 여닫는 문이 있으면 그 벽의 물리 몸체를 돌려준다. */
export function buildPlace(scene, map, background) {
  const { width, height } = scene.scale;
  scene.add.image(width / 2, height / 2, background).setDisplaySize(width, height);

  let gateBody;
  for (const wall of map.walls) {
    const { x1, y1, x2, y2 } = wall;
    const length = Math.hypot(x2 - x1, y2 - y1);
    const body = scene.matter.add.rectangle((x1 + x2) / 2, (y1 + y2) / 2, length + 4, 4, {
      isStatic: true,
      friction: 0,
      angle: Math.atan2(y2 - y1, x2 - x1),
      label: 'wall',
    });
    if (wall === map.gate) gateBody = body;
  }
  for (const { x, y } of map.barriers) {
    scene.add.image(x, y, 'barrier').setOrigin(0.48, 0.75).setDisplaySize(51, 51).setDepth(y);
  }
  return gateBody;
}

export function createMoveKeys(scene) {
  return scene.input.keyboard.addKeys(MOVE_KEYS);
}

/** 눌린 키를 [dx, dy] (-1 / 0 / 1)로 바꾼다. */
export function readMove(k) {
  const right = k.RIGHT.isDown || k.D.isDown;
  const left = k.LEFT.isDown || k.A.isDown;
  const down = k.DOWN.isDown || k.S.isDown;
  const up = k.UP.isDown || k.W.isDown;
  return [right - left, down - up];
}

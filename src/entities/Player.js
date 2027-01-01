const SPEED = 2; // 물리 스텝(1/60초)당 px
const SCALE = 0.42;
const DIRECTIONS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
// 왼쪽을 볼 때는 오른쪽 그림을 뒤집어 쓴다.
const FLIPPED = { SW: 'SE', W: 'E', NW: 'NE' };

export class Player {
  constructor(scene, x, y) {
    this.body = scene.matter.add.circle(x, y, 8, {
      label: 'player',
      friction: 0,
      frictionAir: 0,
      inertia: Infinity,
    });
    this.matter = scene.matter;
    this.shadow = scene.add.ellipse(x, y, 26, 11, 0x000000, 0.45);
    this.sprite = scene.add.image(x, y, 'player_NE').setOrigin(0.5, 0.97).setScale(SCALE);
    this.walkTime = 0;
    this.facingAngle = -Math.PI / 4;
    this.direction = 'NE';
  }

  get x() {
    return this.body.position.x;
  }

  get y() {
    return this.body.position.y;
  }

  /** dx, dy: -1 / 0 / 1 */
  move(dx, dy, delta) {
    const len = Math.hypot(dx, dy);
    this.matter.body.setVelocity(this.body, len ? { x: (dx / len) * SPEED, y: (dy / len) * SPEED } : { x: 0, y: 0 });

    if (len) {
      this.face(Math.atan2(dy, dx));
      this.walkTime += delta;
    } else {
      this.walkTime = 0;
    }
  }

  /** 가장 가까운 8방향을 고른다. 그림은 syncSprite에서 바뀐다. */
  face(angle) {
    this.facingAngle = angle;
    const index = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
    this.direction = DIRECTIONS[index];
  }

  /** 물리 위치에 그림을 맞춘다. 걸을 때는 위아래로 흔들고, 몸이 낮을 때 발을 내디딘다. */
  syncSprite() {
    const lift = Math.abs(Math.sin(this.walkTime / 90));
    const bob = lift * 2.5;
    const pose = this.walkTime > 0 && lift < 0.7 ? 'walk' : 'player';
    const source = FLIPPED[this.direction];
    this.sprite.setTexture(`${pose}_${source ?? this.direction}`).setFlipX(Boolean(source));
    this.sprite.setPosition(this.x, this.y + 3 - bob).setDepth(this.y);
    this.shadow.setPosition(this.x, this.y + 2).setDepth(this.y - 0.5);
  }
}

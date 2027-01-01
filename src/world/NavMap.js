const CELL = 8; // 길찾기 격자 한 칸(px)
const COLS = 960 / CELL;
const ROWS = Math.ceil(540 / CELL);
const CLEARANCE = 13; // 로봇 몸 반지름 + 벽 두께 + 여유

const center = (i) => ({ x: ((i % COLS) + 0.5) * CELL, y: (Math.floor(i / COLS) + 0.5) * CELL });

/** 한 장소의 벽, 시야, 길찾기 계산. Phaser에 의존하지 않는다. */
export class NavMap {
  /**
   * @param {number[][]} walkable - 걸어 다닐 수 있는 구역의 외곽선 [x, y]
   * @param {number[][]} segments - 배경에 그려진 벽 [x1, y1, x2, y2]
   * @param {{x:number, y:number}[]} barriers - 추가로 놓는 엄폐물(barrier.png)의 바닥 중심
   * @param {number[]} [gate] - openGate()로 열 수 있는 벽 [x1, y1, x2, y2]
   */
  constructor({ walkable, segments = [], barriers = [], gate }) {
    const toWall = ([x1, y1, x2, y2]) => ({ x1, y1, x2, y2 });
    this.barriers = barriers;
    this.outline = walkable.map((point, i) => toWall([...point, ...walkable[(i + 1) % walkable.length]]));
    this.gate = gate ? toWall(gate) : null;
    /** 이동과 시야를 모두 막는 선분 목록 */
    this.walls = [
      ...this.outline,
      ...segments.map(toWall),
      ...barriers.map(({ x, y }) => toWall([x - 21, y - 10, x + 21, y + 10])),
    ];
    if (this.gate) this.walls.push(this.gate);
    this._buildGrid();
  }

  openGate() {
    this.walls = this.walls.filter((wall) => wall !== this.gate);
    this._buildGrid();
  }

  _buildGrid() {
    this.open = Array.from({ length: COLS * ROWS }, (_, i) => {
      const { x, y } = center(i);
      return this.isInside(x, y) && this.wallDistance(x, y) >= CLEARANCE;
    });
  }

  /** (x, y)에서 angle 방향으로 쏜 광선이 벽에 닿는 거리. 닿지 않으면 maxDist */
  castRay(x, y, angle, maxDist) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let best = maxDist;
    for (const w of this.walls) {
      const ex = w.x2 - w.x1;
      const ey = w.y2 - w.y1;
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((w.x1 - x) * ey - (w.y1 - y) * ex) / den;
      const u = ((w.x1 - x) * dy - (w.y1 - y) * dx) / den;
      if (t >= 0 && t < best && u >= 0 && u <= 1) best = t;
    }
    return best;
  }

  hasLineOfSight(ax, ay, bx, by) {
    const dist = Math.hypot(bx - ax, by - ay);
    return this.castRay(ax, ay, Math.atan2(by - ay, bx - ax), dist) >= dist;
  }

  isInside(x, y) {
    let inside = false;
    for (const { x1, y1, x2, y2 } of this.outline) {
      if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
    }
    return inside;
  }

  /** 가장 가까운 벽까지의 거리 */
  wallDistance(x, y) {
    let best = Infinity;
    for (const w of this.walls) {
      const ex = w.x2 - w.x1;
      const ey = w.y2 - w.y1;
      const t = Math.max(0, Math.min(1, ((x - w.x1) * ex + (y - w.y1) * ey) / (ex * ex + ey * ey)));
      best = Math.min(best, Math.hypot(x - w.x1 - ex * t, y - w.y1 - ey * t));
    }
    return best;
  }

  _nearestOpenCell(x, y) {
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < this.open.length; i++) {
      if (!this.open[i]) continue;
      const c = center(i);
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestDist && (d < CELL || this.hasLineOfSight(x, y, c.x, c.y))) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }

  /** 두 점 사이를 몸이 벽에 걸리지 않고 곧장 갈 수 있는지 */
  _isClearPath(a, b) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4);
    for (let s = 1; s < steps; s++) {
      const x = a.x + ((b.x - a.x) * s) / steps;
      const y = a.y + ((b.y - a.y) * s) / steps;
      if (this.wallDistance(x, y) < CLEARANCE - 1) return false;
    }
    return this.hasLineOfSight(a.x, a.y, b.x, b.y);
  }

  /** from에서 to까지 벽을 돌아가는 경유점 목록. 길이 없으면 빈 배열 */
  findPath(from, to) {
    if (this._isClearPath(from, to)) return [{ x: to.x, y: to.y }];

    const start = this._nearestOpenCell(from.x, from.y);
    const goal = this._nearestOpenCell(to.x, to.y);
    if (start < 0 || goal < 0) return [];

    const g = center(goal);
    const estimate = (i) => Math.hypot(center(i).x - g.x, center(i).y - g.y);
    const cost = new Map([[start, 0]]);
    const prev = new Map();
    const queue = new Map([[start, estimate(start)]]);

    while (queue.size) {
      let cur = -1;
      let low = Infinity;
      for (const [i, f] of queue) if (f < low) [cur, low] = [i, f];
      if (cur === goal) break;
      queue.delete(cur);

      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const next = cur + ox + oy * COLS;
          if (next === cur || !this.open[next]) continue;
          const c = cost.get(cur) + Math.hypot(ox, oy) * CELL;
          if (c < (cost.get(next) ?? Infinity)) {
            cost.set(next, c);
            prev.set(next, cur);
            queue.set(next, c + estimate(next));
          }
        }
      }
    }
    if (goal !== start && !prev.has(goal)) return [];

    const cells = [{ x: to.x, y: to.y }];
    for (let i = goal; i !== undefined; i = prev.get(i)) cells.unshift(center(i));

    // 곧장 갈 수 있는 구간은 합쳐서 움직임을 부드럽게 한다.
    const path = [];
    let at = from;
    let i = 0;
    while (i < cells.length) {
      let j = cells.length - 1;
      while (j > i && !this._isClearPath(at, cells[j])) j--;
      path.push(cells[j]);
      at = cells[j];
      i = j + 1;
    }
    return path;
  }
}

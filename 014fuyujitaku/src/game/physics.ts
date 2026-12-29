// 実の動きとくっつき。円だけの自前の物理（位置を直してから速さを出す方式）。
// 点数・連鎖・北風のタイミングなどのルールは game.ts が受けもつ。
import { BOX } from './constants';
import {
  AIR_DRAG,
  FRICTION,
  GRAVITY,
  GROW_FROM,
  GROW_TIME,
  ITERATIONS,
  MAX_SPEED,
  MERGE_GAP,
  MERGE_REST,
  NUTS,
  OVERFLOW_GRACE,
  PUSH_SPEED,
  STEP,
  TOP_LEVEL
} from './tuning';

export interface Nut {
  readonly id: number;
  readonly level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 今の半径（できた直後はふくらんでいる途中）。 */
  r: number;
  /** 見た目だけの回転。 */
  angle: number;
  /** 落としてから（できてから）の秒数。 */
  age: number;
  /** 一度はほかの実か床にふれた。 */
  touched: boolean;
  /** あふれる線の上に続けている秒数。 */
  over: number;
  // --- 1 回の計算の中だけで使う ---
  prevX: number;
  prevY: number;
  speedBefore: number;
  contact: boolean;
  /** 次に「こつん」と鳴らせるまでの秒数。 */
  knockWait: number;
}

/** これより急に遅くなったら「ぶつかった」とする（px/秒）。 */
const KNOCK_LOSS = 150;
const KNOCK_WAIT = 0.12;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export class World {
  nuts: Nut[] = [];
  /** 実がぶつかったとき（音用）。 */
  onKnock: (nut: Nut, loss: number) => void = () => {};
  private nextId = 1;

  add(level: number, x: number, y: number): Nut {
    const nut: Nut = {
      id: this.nextId++,
      level,
      x,
      y,
      vx: 0,
      vy: 0,
      r: NUTS[level]!.r,
      angle: 0,
      age: 0,
      touched: false,
      over: 0,
      prevX: x,
      prevY: y,
      speedBefore: 0,
      contact: false,
      knockWait: 0
    };
    this.nuts.push(nut);
    return nut;
  }

  remove(nut: Nut): void {
    this.nuts = this.nuts.filter((n) => n !== nut);
  }

  /** 1 刻み進める。くっついたら、できた実を返す（1 回に 1 組まで）。 */
  step(wind: number): Nut | null {
    this.move(wind);
    for (let k = 0; k < ITERATIONS; k++) this.separate();
    this.settle();
    return this.merge();
  }

  private move(wind: number): void {
    for (const n of this.nuts) {
      const full = NUTS[n.level]!.r;
      n.age += STEP;
      n.r = Math.min(full, n.r + (full * (1 - GROW_FROM) * STEP) / GROW_TIME);
      n.vx = (n.vx + wind * STEP) * (1 - AIR_DRAG * STEP);
      n.vy += GRAVITY * STEP;
      n.speedBefore = Math.hypot(n.vx, n.vy);
      n.prevX = n.x;
      n.prevY = n.y;
      n.x += n.vx * STEP;
      n.y += n.vy * STEP;
      n.contact = false;
    }
  }

  /** 重なりを 1 回直す。大きい実ほど動きにくい（面積の逆の比で分ける）。 */
  private separate(): void {
    const nuts = this.nuts;
    for (let i = 0; i < nuts.length; i++) {
      const a = nuts[i]!;
      for (let j = i + 1; j < nuts.length; j++) {
        const b = nuts[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const reach = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= reach * reach) continue;
        const d = Math.sqrt(d2) || 0.01;
        const nx = dx / d;
        const ny = dy / d;
        const depth = reach - d;
        const areaA = a.r * a.r;
        const areaB = b.r * b.r;
        const shareA = areaB / (areaA + areaB);
        const shareB = 1 - shareA;
        a.x -= nx * depth * shareA;
        a.y -= ny * depth * shareA;
        b.x += nx * depth * shareB;
        b.y += ny * depth * shareB;
        // 摩擦：横にずれる動きを、重なりの FRICTION 倍まで打ち消す
        const tx = -ny;
        const ty = nx;
        const slip = (b.x - b.prevX - (a.x - a.prevX)) * tx + (b.y - b.prevY - (a.y - a.prevY)) * ty;
        const grip = clamp(slip, -FRICTION * depth, FRICTION * depth);
        a.x += tx * grip * shareA;
        a.y += ty * grip * shareA;
        b.x -= tx * grip * shareB;
        b.y -= ty * grip * shareB;
        a.contact = b.contact = a.touched = b.touched = true;
      }
    }
    for (const n of nuts) {
      // 壁は、すばこの口より上にも見えないまま続いている
      n.x = clamp(n.x, BOX.left + n.r, BOX.right - n.r);
      const sunk = n.y - (BOX.bottom - n.r);
      if (sunk > 0) {
        n.y -= sunk;
        n.x -= clamp(n.x - n.prevX, -FRICTION * sunk * 2, FRICTION * sunk * 2);
        n.contact = n.touched = true;
      }
    }
  }

  /** 動いた距離から速さを出し直す。 */
  private settle(): void {
    for (const n of this.nuts) {
      n.vx = (n.x - n.prevX) / STEP;
      n.vy = (n.y - n.prevY) / STEP;
      const speed = Math.hypot(n.vx, n.vy);
      const limit = Math.min(MAX_SPEED, n.contact ? Math.max(PUSH_SPEED, n.speedBefore) : Infinity);
      if (speed > limit) {
        n.vx *= limit / speed;
        n.vy *= limit / speed;
      }
      n.knockWait = Math.max(0, n.knockWait - STEP);
      if (!n.contact) continue;
      n.angle += (n.x - n.prevX) / n.r;
      const loss = n.speedBefore - Math.min(speed, limit);
      if (loss > KNOCK_LOSS && n.knockWait === 0) {
        n.knockWait = KNOCK_WAIT;
        this.onKnock(n, loss);
      }
    }
  }

  /** いちばん近い 1 組だけをくっつける。 */
  private merge(): Nut | null {
    const nuts = this.nuts;
    let pair: [Nut, Nut] | null = null;
    let nearest = Infinity;
    for (let i = 0; i < nuts.length; i++) {
      const a = nuts[i]!;
      if (a.level >= TOP_LEVEL || a.age < MERGE_REST) continue;
      for (let j = i + 1; j < nuts.length; j++) {
        const b = nuts[j]!;
        if (a.level !== b.level || b.age < MERGE_REST) continue;
        const gap = Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
        if (gap <= MERGE_GAP && gap < nearest) {
          nearest = gap;
          pair = [a, b];
        }
      }
    }
    if (pair === null) return null;
    const [a, b] = pair;
    const level = a.level + 1;
    const full = NUTS[level]!.r;
    this.nuts = nuts.filter((n) => n !== a && n !== b);
    const made = this.add(
      level,
      clamp((a.x + b.x) / 2, BOX.left + full, BOX.right - full),
      Math.min(BOX.bottom - full, (a.y + b.y) / 2)
    );
    made.vx = (a.vx + b.vx) / 2;
    made.vy = (a.vy + b.vy) / 2;
    made.r = full * GROW_FROM;
    made.angle = (a.angle + b.angle) / 2;
    made.touched = true;
    return made;
  }

  /** あふれの時計を進める。frozen のあいだは進めない。いちばん進んでいる実を返す。 */
  watchOverflow(frozen: boolean): Nut | null {
    let worst: Nut | null = null;
    for (const n of this.nuts) {
      if (!n.touched || n.age < OVERFLOW_GRACE || n.y - n.r >= BOX.top) n.over = 0;
      else if (!frozen) n.over += STEP;
      if (n.over > (worst?.over ?? 0)) worst = n;
    }
    return worst;
  }

  /** その段階の実のうち、いちばん上にあるもの。落ちている途中の実は後まわし。 */
  topOf(level: number): Nut | null {
    let best: Nut | null = null;
    for (const n of this.nuts) {
      if (n.level !== level) continue;
      if (best === null || (n.touched !== best.touched ? n.touched : n.y < best.y)) best = n;
    }
    return best;
  }
}

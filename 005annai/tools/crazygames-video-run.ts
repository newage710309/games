// 申請用動画の自動操作（録画専用。ゲームには入らない）。種を決めた通しプレイを 1/60 秒ずつ進めるので、何度でも同じ動きになる。
import { Game, correctDir, seededRandom } from '../src/game/game';
import type { Dir } from '../src/game/input';

const FPS = 60;

/** 面ごとの、次の人を案内するまでのおおよその秒数。3 面は列に少しずつ追いつかれる。 */
const PACE = [0.5, 0.62, 0.92];
/** 次の人が受付まで 1.35 人ぶんより近くなったらあわてて急ぎ、2 人ぶんまで押しもどしたら落ちつく。 */
const HURRY_FROM = 1.35;
const HURRY_TO = 2;
const HURRY_PACE = 0.4;

export class Run {
  readonly game = new Game({ play: () => {}, muted: true, toggleMute: () => true });
  frame = 0;
  /** 案内した記録（場面を選ぶときに使う）。 */
  readonly log: { frame: number; stage: number; dir: Dir; who: string; front: number }[] = [];
  private readonly rand: () => number;
  private wait = 0;
  private hurry = false;
  private last: Dir | null = null;

  constructor(seed: number) {
    this.game.setRandom(seededRandom(seed));
    this.rand = seededRandom(seed + 1);
    this.game.start();
  }

  step(): void {
    const g = this.game;
    this.guide();
    g.update(1 / FPS);
    this.frame++;
    if (g.phase === 'demo') g.tap(null, null);
  }

  /** 正しい向きにだけ案内する。間隔は人のようにばらつかせ、向きが変わるときと変装した雪だるまのときは少し迷う。 */
  private guide(): void {
    const g = this.game;
    if (g.phase !== 'playing') {
      this.wait = 0.35;
      this.hurry = false;
      return;
    }
    this.wait -= 1 / FPS;
    const head = g.queue[0];
    if (this.wait > 0 || head === undefined) return;
    const dir = correctDir(head.guest);
    this.log.push({ frame: this.frame, stage: g.stageIndex + 1, dir, who: head.guest.type === 'snow' ? `snow-${head.guest.disguise}` : head.guest.kind, front: g.front });
    g.swipe(dir);
    this.last = dir;

    const next = g.queue[0];
    if (next === undefined) return;
    if (g.front < HURRY_FROM) this.hurry = true;
    else if (g.front > HURRY_TO) this.hurry = false;
    const pace = this.hurry ? HURRY_PACE : PACE[g.stageIndex]!;
    const turn = correctDir(next.guest) === this.last ? -0.05 : 0.03;
    const doubt = next.guest.type === 'snow' && next.guest.disguise !== 'none' ? 0.1 : 0;
    this.wait = pace * (0.82 + this.rand() * 0.36) + turn + doubt;
  }
}

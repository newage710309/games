// 自動プレイ。腕前の違う 3 種類のボットで、難しさを数字で確かめる（npm run bot）。
import { BOX } from './constants';
import { Game, daysOf, seededRandom, type GameAudio, type Rand } from './game';
import { GOAL_DAYS, NUTS, STEP } from './tuning';
import type { Nut } from './physics';

export type Skill = 'random' | 'normal' | 'good';

interface SkillSpec {
  readonly name: string;
  /** 落としてから次を落とすまで、ようすを見る時間（秒）。 */
  readonly wait: number;
  /** ねらいのずれ（±px）と、判断の気まぐれ。 */
  readonly miss: number;
  readonly whim: number;
}

export const SKILLS: Record<Skill, SkillSpec> = {
  random: { name: 'でたらめに落とす', wait: 0.9, miss: 0, whim: 0 },
  normal: { name: 'ふつう（同じ実をねらう。ずれあり）', wait: 0.9, miss: 14, whim: 40 },
  good: { name: '上手（大きさの順と高さも考える）', wait: 1.1, miss: 4, whim: 4 }
};

const silent: GameAudio = { muted: true, toggleMute: () => true, play() {}, merge() {}, knock() {} };

/** x に落としたとき、止まる高さと、当たる実。 */
function landing(nuts: readonly Nut[], x: number, r: number): { y: number; hit: Nut | null } {
  let y: number = BOX.bottom - r;
  let hit: Nut | null = null;
  for (const n of nuts) {
    const dx = Math.abs(n.x - x);
    const reach = r + n.r;
    if (dx >= reach) continue;
    const top = n.y - Math.sqrt(reach * reach - dx * dx);
    if (top < y) {
      y = top;
      hit = n;
    }
  }
  return { y, hit };
}

/** 落とす場所を決める。 */
export function choose(game: Game, skill: Skill, rand: Rand): number {
  const level = game.holding;
  const r = NUTS[level]!.r;
  const lo = BOX.left + r;
  const hi = BOX.right - r;
  if (skill === 'random') return lo + rand() * (hi - lo);
  const good = skill === 'good';
  const nuts = game.world.nuts;
  let best = -Infinity;
  let at = lo;
  for (let x = lo; x <= hi; x += 6) {
    const { y, hit } = landing(nuts, x, r);
    let value = y * 0.5 + rand() * SKILLS[skill].whim;
    if (hit?.level === level) value += 300;
    else if (hit !== null && good) {
      value -= Math.max(0, level - hit.level) * 18;
      if (hit.level === level + 1) value += 45;
    }
    if (good) {
      for (const n of nuts) if (n.level === level && n !== hit) value -= Math.abs(n.x - x) * 0.12;
      if (y - r < BOX.top + 20) value -= 150;
    }
    if (value > best) {
      best = value;
      at = x;
    }
  }
  return at + (rand() * 2 - 1) * SKILLS[skill].miss;
}

export interface BotResult {
  score: number;
  drops: number;
  best: number;
  friends: number;
  /** 遊んだ時間（秒）。 */
  seconds: number;
  reachedGoal: boolean;
}

export function playOnce(skill: Skill, seed: number, events = true, maxDrops = 3000): BotResult {
  const game = new Game(silent, { seed, events });
  const rand = seededRandom(seed * 7 + 1);
  game.start();
  let seconds = 0;
  let waited = Infinity;
  while (game.phase === 'playing' && game.drops < maxDrops) {
    if (game.canDrop && waited >= SKILLS[skill].wait) {
      game.pointerMove(choose(game, skill, rand), BOX.bottom);
      game.drop();
      waited = 0;
    }
    game.step();
    waited += STEP;
    seconds += STEP;
  }
  const { score, drops, best, friends } = game;
  return { score, drops, best, friends, seconds, reachedGoal: daysOf(score) >= GOAL_DAYS };
}

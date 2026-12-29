// 進行：場面、落とす操作、得点と連鎖、北風、リスとこぐま、ふゆごもりの実、終わり方。
import { platform } from '../platform';
import type { FriendKind } from './guests';
import { BOX, HOLD_Y, VISITOR, TOP_BAR_H } from './constants';
import { World, type Nut } from './physics';
import {
  BAG,
  CHAIN_MAX,
  CHAIN_WINDOW,
  CYCLE,
  DROP_COOLDOWN,
  ENDING_TIME,
  EVENT_DELAY,
  FRIEND_POINTS,
  GOAL_DAYS,
  HATCH_TIME,
  KEY_SPEED,
  MAX_FRAME,
  NUTS,
  OPENING,
  OVERFLOW_TIME,
  OVERFLOW_WARN,
  POINTS_PER_DAY,
  BEAR_GIFT,
  VISIT_AT,
  VISIT_DEFAULT,
  VISIT_LEVELS,
  VISIT_NOTICE_AT,
  VISIT_RATE,
  VISIT_TAKE_TIME,
  STEP,
  TOP_LEVEL,
  WIND_ACCEL,
  WIND_AT,
  WIND_CALM,
  WIND_NOTICE_AT,
  WIND_TIME
} from './tuning';

/**
 * 流れ：title → playing → ending（ひと息つく）→ result → playing（もういちど）/ title
 */
export type Phase = 'title' | 'playing' | 'ending' | 'result' | 'paused';

export type Rand = () => number;

export type SoundName =
  | 'drop'
  | 'rattle'
  | 'crack'
  | 'friend'
  | 'chime'
  | 'gust'
  | 'squirrel'
  | 'thanks'
  | 'bear'
  | 'feast'
  | 'sorry'
  | 'alarm'
  | 'finish'
  | 'record'
  | 'start'
  | 'select';

/** ゲームが使う音（自動プレイでは何も鳴らさないものを渡す）。 */
export interface GameAudio {
  readonly muted: boolean;
  toggleMute(): boolean;
  play(name: SoundName): void;
  /** くっつく音。段階が上がるほど低く太く、連鎖が進むほど高く。 */
  merge(level: number, chain: number): void;
  /** 実がぶつかる音。大きい実ほど低い。 */
  knock(level: number, strength: number): void;
}

export interface Button {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** 見た目（8,8〜46,44）より広く、押しやすくしてある。 */
export const PAUSE_BUTTON: Button = { x: 0, y: 0, w: 54, h: TOP_BAR_H };

export type PauseItem = 'resume' | 'sound' | 'language' | 'title';
/** ポーズの項目。配信先で出せないものは抜いて、すき間をつめる。 */
export const PAUSE_MENU: readonly { readonly id: PauseItem; readonly box: Button }[] = (
  ['resume', 'sound', 'language', 'title'] as const
)
  .filter((id) => (id !== 'sound' || platform.muteControl) && (id !== 'language' || platform.languageSwitch))
  .map((id, k) => (k === 0 ? { id, box: { x: 100, y: 231, w: 280, h: 58 } } : { id, box: { x: 100, y: 244 + k * 68, w: 280, h: 52 } }));

export const RESULT_BUTTONS: { readonly again: Button; readonly title: Button } = {
  again: { x: 110, y: 446, w: 260, h: 56 },
  title: { x: 140, y: 542, w: 200, h: 48 }
};
/** 結果の板が出てから、押せるようになるまで（秒）。 */
const RESULT_GUARD = 0.3;

/** 実の中で眠っていたなかま。出てくる順。 */
export const FRIENDS: readonly FriendKind[] = ['shimaenaga', 'momonga', 'usagi', 'yamagara', 'kitsune'];

/** 北風とおねだりは、始まってからの時間 t で進む。 */
export interface GameEvent {
  readonly kind: 'wind' | 'visit';
  t: number;
}

/** おねだりに来るお客さん。リスは 1 つ、こぐまはぜんぶ持っていく。 */
export interface Visitor {
  readonly who: 'risu' | 'kuma';
  /** ほしい実の段階。 */
  readonly want: number;
  mood: 'ask' | 'happy' | 'sad';
  /** 今の mood になってからの秒数。 */
  t: number;
  /** もらった実の、もとの位置と角度。 */
  gifts: readonly { x: number; y: number; angle: number }[];
}

/** くっついた場所に出す点。 */
export interface Pop {
  readonly points: number;
  readonly times: number;
  readonly level: number;
  readonly x: number;
  readonly y: number;
  t: number;
}

/** 割れた実から飛び出すなかま。 */
export interface Hatch {
  readonly friend: FriendKind;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  t: number;
}

/** 大きな知らせ（1 つずつ順に出す）。 */
export type Banner = { readonly kind: 'friend'; readonly friend: FriendKind } | { readonly kind: 'goal' };

export const POP_TIME = 0.9;
export const HATCH_SHOW = 1.9;
export const BANNER_TIME = 1.9;
/** 北風の大きなお知らせを出す時間。 */
export const WIND_CARD_TIME = 3;
/** お客さんが帰るまで見えている時間。 */
export const VISIT_LEAVE = 2.2;
/** もらったときは、お礼を言うぶん長くいる。 */
export const VISIT_THANKS = 3.2;
export const visitStay = (s: Visitor): number => (s.mood === 'happy' ? VISIT_THANKS : VISIT_LEAVE);

/** 実 1 つぶんのお礼の点。 */
export const giftPoints = (v: Visitor): number => (v.who === 'risu' ? NUTS[v.want]!.points * VISIT_RATE : BEAR_GIFT);

const inside = (b: Button, x: number, y: number): boolean => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const daysOf = (score: number): number => Math.floor(score / POINTS_PER_DAY);

/** 種つきの乱数（mulberry32）。同じ種なら同じ流れになる。 */
export function seededRandom(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface GameOptions {
  /** 乱数の種。なければ毎回ちがう流れになる。 */
  seed?: number;
  /** 北風とおねだりを出すか（ボットで比べるときだけ false にする）。 */
  events?: boolean;
}

export class Game {
  phase: Phase = 'title';
  /** 今の場面になってからの秒数。 */
  phaseTime = 0;
  /** 飾りの動きに使う通しの時間。 */
  time = 0;
  hiScore = 0;
  newHiScore = false;

  world = new World();
  score = 0;
  drops = 0;
  /** いちばん大きく育った実の段階。 */
  best = 1;
  /** 会えたなかまの数。 */
  friends = 0;

  /** 続いている連鎖の数。 */
  chain = 0;
  private sinceMerge = Infinity;
  /** 2 れんさ以上の知らせ（t は出してからの秒数）。 */
  chainShow: { n: number; x: number; y: number; t: number } | null = null;

  /** これから落とす実。先頭が持っている実、次が「つぎ」。 */
  queue: number[] = [];
  private bag: number[] = [];
  /** 指・マウス・キーで決めた x（壁で止める前の値）。 */
  private aimX = 240;
  private axis = 0;
  /** 次を落とせるまでの秒数。 */
  cooldown = 0;

  event: GameEvent | null = null;
  visitor: Visitor | null = null;
  /** この回の、あふれの時計がいちばん進んでいる実。 */
  danger: Nut | null = null;
  private alarmWait = 0;

  pops: Pop[] = [];
  hatches: Hatch[] = [];
  banners: { banner: Banner; t: number }[] = [];
  /** 北風の大きなお知らせを出してからの秒数。出していなければ null。 */
  windCard: number | null = null;
  /** さくらちゃんが飛ぶ高さに使う、持っている実の半径（なめらかに変わる）。 */
  carryR = NUTS[1]!.r;
  /** 画面のゆれ（1 → 0）。 */
  shake = 0;
  private goalShown = false;
  /** 最初の回の、落とすまでの操作案内。 */
  showHowTo = false;
  private runs = 0;

  /** 押している指・マウス。押し始めた場面でだけ効く。 */
  private press: { phase: Phase; onPause: boolean; x: number; y: number } | null = null;
  private carry = 0;

  /** 自己ベストが変わったとき（保存用）。 */
  onHiScore: (score: number) => void = () => {};
  /** ポーズ画面で言語を切り替えたとき。 */
  onLanguage: () => void = () => {};

  /** 実の順番と、お客さんのほしい実。別々にして、遊び方が変わっても実の順番は変わらないようにする。 */
  private bagRand: Rand;
  private wishRand: Rand;
  private readonly events: boolean;

  constructor(
    private readonly audio: GameAudio,
    options: GameOptions = {}
  ) {
    const { seed, events = true } = options;
    this.bagRand = seed === undefined ? Math.random : seededRandom(seed);
    this.wishRand = seed === undefined ? Math.random : seededRandom(seed + 7919);
    this.events = events;
  }

  // --- 見るだけの値 --------------------------------------------------------

  get muted(): boolean {
    return this.audio.muted;
  }
  get days(): number {
    return daysOf(this.score);
  }
  get holding(): number {
    return this.queue[0] ?? 1;
  }
  get next(): number {
    return this.queue[1] ?? 1;
  }
  /** 持っている実の x。壁からはみ出す分は、半径だけ内側で止める。 */
  get holdX(): number {
    const r = NUTS[this.holding]!.r;
    return clamp(this.aimX, BOX.left + r, BOX.right - r);
  }
  get canDrop(): boolean {
    return this.phase === 'playing' && this.cooldown <= 0 && this.event === null;
  }
  /** 指を上の帯まで動かしている（ここではなすと、落とさない）。 */
  get cancelling(): boolean {
    return this.phase === 'playing' && this.press !== null && !this.press.onPause && this.press.y < TOP_BAR_H;
  }
  /** ひとまわりの中で落とした数（0〜29）。 */
  private get turn(): number {
    return this.drops % CYCLE;
  }
  /** 北風の向き。1 回目が右、2 回目が左、と交互。 */
  get windDir(): 1 | -1 {
    return Math.floor(Math.max(0, this.drops - 1) / CYCLE) % 2 === 0 ? 1 : -1;
  }
  /** 北風の予告を出しているか。left は残りの数（0 なら、もうすぐふく・ふいている）。 */
  get windNotice(): { left: number } | null {
    if (!this.events) return null;
    if (this.event?.kind === 'wind') return this.event.t < EVENT_DELAY + WIND_TIME ? { left: 0 } : null;
    return this.turn >= WIND_NOTICE_AT && this.turn < WIND_AT ? { left: WIND_AT - this.turn } : null;
  }
  get blowing(): boolean {
    return this.event?.kind === 'wind' && this.event.t >= EVENT_DELAY && this.event.t < EVENT_DELAY + WIND_TIME;
  }
  /** 風の演出の強さ 0〜1。予告のそよ風 → ふく直前に強まる → ふく → やむ。実の動きには関係しない。 */
  get windPower(): number {
    if (this.event?.kind === 'wind') {
      const t = this.event.t;
      if (t < EVENT_DELAY) return 0.4 + (0.4 * t) / EVENT_DELAY;
      return Math.max(0, Math.min(1, 1 - (t - EVENT_DELAY - WIND_TIME) / WIND_CALM));
    }
    const notice = this.windNotice;
    return notice === null ? 0 : notice.left > 1 ? 0.25 : 0.35;
  }
  /** お客さんが実をもらうまでの残りの数。 */
  get visitLeft(): number {
    return this.event?.kind === 'visit' ? 0 : VISIT_AT - this.turn;
  }
  /** お客さんがほしがっている種類の実すべて。 */
  get wanted(): readonly Nut[] {
    const v = this.visitor;
    return v?.mood === 'ask' ? this.world.nuts.filter((n) => n.level === v.want) : [];
  }
  get warning(): boolean {
    return this.danger !== null && this.danger.over > OVERFLOW_WARN;
  }

  /** 配信先に保存されていた記録を反映する（遊び始めたあとに届くこともある）。 */
  restoreHiScore(score: number): void {
    this.hiScore = Math.max(this.hiScore, score);
  }

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
    this.press = null;
    this.axis = 0;
  }

  // --- 入力 ---------------------------------------------------------------
  // 座標はゲームの画面のもの。キャンバスの外（下の余白など）なら、はみ出した値のまま届く。

  // マウス：実はカーソルの真下。タッチ：触っただけでは動かず、指を動かした分だけ動く。

  pointerDown(x: number, y: number, touch = false): void {
    const onPause = this.phase === 'playing' && inside(PAUSE_BUTTON, x, y);
    this.press = { phase: this.phase, onPause, x, y };
    if (!onPause && !touch) this.aim(x);
  }

  /** 押しながら、またはマウスを動かしただけ。 */
  pointerMove(x: number, y: number, touch = false): void {
    const { press } = this;
    if (press?.onPause !== true) {
      if (!touch) this.aim(x);
      // 壁の内側の位置に足していくので、壁に当たったあとも、指を返せばすぐ動く
      else if (press !== null) this.aim(this.holdX + x - press.x);
    }
    if (press !== null) {
      press.x = x;
      press.y = y;
    }
  }

  pointerUp(x: number, y: number, touch = false): void {
    this.pointerMove(x, y, touch);
    const press = this.press;
    this.press = null;
    // 押し始めと場面が変わっていたら、何もしない（落とす操作の続きで、結果を飛ばさないため）
    if (press === null || press.phase !== this.phase) return;
    switch (this.phase) {
      case 'title':
        this.start();
        break;
      case 'playing':
        if (press.onPause) {
          if (inside(PAUSE_BUTTON, x, y)) this.togglePause();
        } else if (y >= TOP_BAR_H) {
          this.drop();
        }
        break;
      case 'paused':
        this.choosePause(PAUSE_MENU.find((m) => inside(m.box, x, y))?.id);
        break;
      case 'result':
        if (this.phaseTime < RESULT_GUARD) break;
        if (inside(RESULT_BUTTONS.again, x, y)) this.start();
        else if (inside(RESULT_BUTTONS.title, x, y)) this.toTitle();
        break;
      default:
        break;
    }
  }

  /** 指が取り消された（通知が出たなど）。落とさず、持ったままにする。 */
  pointerCancel(): void {
    this.press = null;
  }

  private aim(x: number): void {
    if (this.phase === 'playing') this.aimX = x;
  }

  /** キーの向き（-1, 0, 1）。 */
  setAxis(dir: number): void {
    this.axis = dir;
  }

  /** Space・Enter。落とすのは Space だけ。 */
  confirm(key: 'space' | 'enter'): void {
    if (this.phase === 'title') this.start();
    else if (this.phase === 'paused') this.togglePause();
    else if (this.phase === 'result' && this.phaseTime >= RESULT_GUARD) this.start();
    else if (this.phase === 'playing' && key === 'space') this.drop();
  }

  private choosePause(item: PauseItem | undefined): void {
    if (item === 'resume') this.togglePause();
    else if (item === 'sound') this.toggleMute();
    else if (item === 'language') {
      this.audio.play('select');
      this.onLanguage();
    } else if (item === 'title') {
      this.audio.play('select');
      this.saveHi();
      this.toTitle();
    }
  }

  private pausedTime = 0;

  togglePause(): void {
    if (this.phase === 'playing') {
      this.pausedTime = this.phaseTime;
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
      this.phaseTime = this.pausedTime;
    } else return;
    this.audio.play('select');
  }

  /** タブが隠れた・配信先に止められたとき。遊んでいる最中ならポーズにして、復帰しても勝手に再開しない。 */
  interrupt(): void {
    this.press = null;
    if (this.phase === 'playing') this.togglePause();
  }

  toggleMute(): void {
    if (!platform.muteControl) return;
    this.audio.toggleMute();
    this.audio.play('select');
  }

  // --- 流れ ---------------------------------------------------------------

  start(): void {
    this.world = new World();
    this.world.onKnock = (nut, loss) => this.audio.knock(nut.level, Math.min(1, loss / 900));
    this.score = 0;
    this.drops = 0;
    this.best = 1;
    this.friends = 0;
    this.newHiScore = false;
    this.chain = 0;
    this.sinceMerge = Infinity;
    this.chainShow = null;
    this.bag = [];
    this.queue = [...OPENING];
    this.cooldown = 0;
    this.event = null;
    this.visitor = null;
    this.danger = null;
    this.alarmWait = 0;
    this.pops = [];
    this.hatches = [];
    this.banners = [];
    this.windCard = null;
    this.shake = 0;
    this.goalShown = false;
    this.carry = 0;
    this.aimX = 240;
    this.showHowTo = this.runs++ === 0;
    this.setPhase('playing');
    this.audio.play('start');
  }

  private toTitle(): void {
    this.setPhase('title');
  }

  private saveHi(): void {
    if (this.score <= this.hiScore) return;
    this.hiScore = this.score;
    this.newHiScore = true;
    this.onHiScore(this.score);
  }

  private finish(): void {
    this.saveHi();
    this.setPhase('ending');
  }

  private toResult(): void {
    this.setPhase('result');
    this.audio.play(this.newHiScore || this.days >= GOAL_DAYS ? 'record' : 'finish');
  }

  // --- 落とす --------------------------------------------------------------

  private draw(): number {
    if (this.bag.length === 0) {
      this.bag = [...BAG];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.bagRand() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j]!, this.bag[i]!];
      }
    }
    return this.bag.pop()!;
  }

  /** 持っている実を落とす。まだ落とせないときは何もしない。 */
  drop(): boolean {
    if (!this.canDrop) return false;
    this.world.add(this.holding, this.holdX, HOLD_Y);
    this.queue.shift();
    while (this.queue.length < 2) this.queue.push(this.draw());
    this.drops++;
    this.chain = 0;
    this.cooldown = DROP_COOLDOWN;
    this.showHowTo = false;
    this.audio.play('drop');
    if (this.events) this.checkTurn();
    return true;
  }

  private checkTurn(): void {
    switch (this.drops % CYCLE || CYCLE) {
      case WIND_NOTICE_AT:
        this.windCard = 0;
        this.audio.play('chime');
        break;
      case WIND_AT:
        this.event = { kind: 'wind', t: 0 };
        break;
      case VISIT_NOTICE_AT: {
        // リスとこぐまが、かわるがわる来る
        const who = Math.floor(this.drops / CYCLE) % 2 === 0 ? 'risu' : 'kuma';
        this.visitor = { who, want: this.chooseWant(who), mood: 'ask', t: 0, gifts: [] };
        this.audio.play(who === 'risu' ? 'squirrel' : 'bear');
        break;
      }
      case VISIT_AT:
        this.event = { kind: 'visit', t: 0 };
        break;
      default:
        break;
    }
  }

  /** ほしい実を、すばこにあるものから選ぶ。こぐまは、小さい実のうち、数の多いほうをほしがる。 */
  private chooseWant(who: Visitor['who']): number {
    const count = (lv: number): number => this.world.nuts.filter((n) => n.level === lv).length;
    let have: number[] = VISIT_LEVELS[who].filter((lv) => count(lv) > 0);
    if (have.length === 0) return VISIT_DEFAULT[who];
    if (who === 'kuma') {
      const most = Math.max(...have.map(count));
      have = have.filter((lv) => count(lv) === most);
    }
    return have[Math.floor(this.wishRand() * have.length)]!;
  }

  // --- 毎フレーム -----------------------------------------------------------

  update(dt: number): void {
    this.time += dt;
    if (this.phase === 'paused') return;
    this.phaseTime += dt;
    if (this.phase === 'playing') {
      if (this.axis !== 0) this.aimX = this.holdX + this.axis * KEY_SPEED * dt;
      this.carry += Math.min(dt, MAX_FRAME);
      while (this.carry >= STEP && this.phase === 'playing') {
        this.carry -= STEP;
        this.step();
      }
    } else if (this.phase === 'ending' && this.phaseTime >= ENDING_TIME) this.toResult();
    this.updateEffects(dt);
  }

  /** ルールを 1 刻み（1/120 秒）進める。 */
  step(): void {
    this.cooldown = Math.max(0, this.cooldown - STEP);
    this.sinceMerge += STEP;
    this.stepEvent();
    const made = this.world.step(this.blowing ? WIND_ACCEL * this.windDir : 0);
    if (made !== null) this.scoreMerge(made);
    const ripe = this.world.nuts.find((n) => n.level === TOP_LEVEL && n.age >= HATCH_TIME);
    if (ripe !== undefined) this.hatch(ripe);
    this.watchOverflow();
  }

  private stepEvent(): void {
    const e = this.event;
    if (e === null) return;
    const was = e.t;
    e.t += STEP;
    const starts = was < EVENT_DELAY && e.t >= EVENT_DELAY;
    if (e.kind === 'wind') {
      if (starts) {
        this.chain = 0;
        this.audio.play('gust');
      }
      if (e.t >= EVENT_DELAY + WIND_TIME + WIND_CALM) this.event = null;
    } else {
      if (starts) this.giveToVisitor();
      if (e.t >= EVENT_DELAY + VISIT_TAKE_TIME) this.event = null;
    }
  }

  private giveToVisitor(): void {
    const v = this.visitor;
    if (v === null) return;
    const top = this.world.topOf(v.want);
    const given = top === null ? [] : v.who === 'risu' ? [top] : [...this.wanted];
    v.t = 0;
    if (given.length === 0) {
      v.mood = 'sad';
      this.audio.play('sorry');
      return;
    }
    v.mood = 'happy';
    v.gifts = given.map(({ x, y, angle }) => ({ x, y, angle }));
    for (const nut of given) this.world.remove(nut);
    const points = giftPoints(v) * given.length;
    this.addPop({ points, times: 1, level: v.want, x: VISITOR.x - 46, y: VISITOR.y - 26, t: 0 });
    this.audio.play(v.who === 'risu' ? 'thanks' : 'feast');
    this.addScore(points);
  }

  private scoreMerge(nut: Nut): void {
    this.chain = this.sinceMerge <= CHAIN_WINDOW ? this.chain + 1 : 1;
    this.sinceMerge = 0;
    const times = Math.min(CHAIN_MAX, this.chain);
    const points = NUTS[nut.level]!.points;
    this.best = Math.max(this.best, nut.level);
    this.addPop({ points, times, level: nut.level, x: nut.x, y: nut.y, t: 0 });
    if (this.chain >= 2) this.chainShow = { n: this.chain, x: nut.x, y: nut.y - NUTS[nut.level]!.r, t: 0 };
    this.audio.merge(nut.level, this.chain);
    if (nut.level === TOP_LEVEL) this.audio.play('rattle');
    this.addScore(points * times);
  }

  /** ふゆごもりの実が割れて、眠っていたなかまが出てくる。 */
  private hatch(nut: Nut): void {
    const friend = FRIENDS[this.friends % FRIENDS.length]!;
    this.world.remove(nut);
    this.friends++;
    this.shake = 1;
    this.hatches.push({ friend, x: nut.x, y: nut.y, angle: nut.angle, t: 0 });
    this.banners.push({ banner: { kind: 'friend', friend }, t: 0 });
    this.audio.play('crack');
    this.audio.play('friend');
    this.addScore(FRIEND_POINTS);
  }

  /** 連鎖では近くで次々に点が出るので、重なる古い点は消す。 */
  private addPop(pop: Pop): void {
    this.pops = this.pops.filter((p) => Math.abs(p.x - pop.x) > 80 || Math.abs(p.y - pop.y) > 40);
    this.pops.push(pop);
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.goalShown || this.days < GOAL_DAYS) return;
    this.goalShown = true;
    this.banners.push({ banner: { kind: 'goal' }, t: 0 });
    this.audio.play('record');
  }

  private watchOverflow(): void {
    // 北風がふいているあいだと、やんで落ち着くまでは、時計を進めない
    const frozen = this.event?.kind === 'wind' && this.event.t >= EVENT_DELAY;
    this.danger = this.world.watchOverflow(frozen);
    if (this.danger !== null && this.danger.over >= OVERFLOW_TIME) {
      this.finish();
      return;
    }
    this.alarmWait = this.warning ? this.alarmWait - STEP : 0;
    if (this.warning && this.alarmWait <= 0) {
      this.alarmWait = 0.5;
      this.audio.play('alarm');
    }
  }

  private updateEffects(dt: number): void {
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < POP_TIME);
    for (const h of this.hatches) h.t += dt;
    this.hatches = this.hatches.filter((h) => h.t < HATCH_SHOW);
    const banner = this.banners[0];
    if (banner !== undefined && (banner.t += dt) >= BANNER_TIME) this.banners.shift();
    if (this.chainShow !== null && (this.chainShow.t += dt) >= 1.1) this.chainShow = null;
    if (this.windCard !== null && (this.windCard += dt) >= WIND_CARD_TIME) this.windCard = null;
    if (this.visitor !== null) {
      this.visitor.t += dt;
      if (this.visitor.mood !== 'ask' && this.visitor.t >= visitStay(this.visitor)) this.visitor = null;
    }
    this.carryR += (NUTS[this.holding]!.r - this.carryR) * Math.min(1, dt * 14);
    this.shake = Math.max(0, this.shake - dt * 3);
  }
}

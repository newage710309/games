// 場面ごとの描画。タイトル・結果・ポーズは screens.ts。
import { t as tr, type TextKey } from '../i18n';
import { BOX, HOLD_Y, VISITOR } from './constants';
import { isTouchDevice, prefersReducedMotion } from './device';
import { BANNER_TIME, giftPoints, HATCH_SHOW, POP_TIME, visitStay, WIND_CARD_TIME, type Game, type Hatch, type Visitor } from './game';
import { drawAnimal } from './guests';
import { drawNext, drawOrder, drawRequest, drawRequestCard, drawTip, REQUEST_CARD, drawTopBar, drawWindCard, drawWindNotice, drawWindStrip, WIND_CARD } from './hud';
import { drawNut, drawNutIcon, NUT_LINE } from './nuts';
import { drawSakura, type SakuraOptions } from './sakura';
import { drawBackground, drawBox, drawRim } from './scene';
import { drawPauseScreen, drawResultScreen, drawTitleScreen } from './screens';
import {
  DROP_COOLDOWN,
  FRIEND_POINTS,
  HATCH_TIME,
  NUTS,
  OVERFLOW_TIME,
  VISIT_TAKE_TIME,
  TOP_LEVEL
} from './tuning';
import { blink, COLOR, num, outlinedText, rr, text, textWidth } from './ui';

type Ctx = CanvasRenderingContext2D;

/** 1 行の説明の高さと、くっついた点が上がる分。 */
const TIP_Y = 262;
const POP_RISE = 24;
/** お客さんが来たときの大きなお知らせを出しておく時間（来てからの秒数）。 */
const CARD_FROM = 0.3;
const CARD_UNTIL = 3.3;

const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));
/** はじめは速く、だんだんゆっくり。 */
const ease = (k: number): number => 1 - (1 - clamp(k)) ** 3;

export function render(ctx: Ctx, game: Game): void {
  if (game.phase === 'title') {
    drawTitleScreen(ctx, game.time, game.hiScore);
    return;
  }
  drawPlay(ctx, game);
  if (game.phase === 'paused') drawPauseScreen(ctx, game.muted);
  else if (game.phase === 'result') drawResultScreen(ctx, game);
}

function drawPlay(ctx: Ctx, game: Game): void {
  const calm = prefersReducedMotion();
  const live = game.phase === 'playing' || game.phase === 'paused';
  drawBackground(ctx, game.time);
  ctx.save();
  if (game.shake > 0 && !calm) ctx.translate(Math.sin(game.time * 70) * 4 * game.shake, Math.cos(game.time * 57) * 3 * game.shake);
  drawBox(ctx);
  if (live) drawGuide(ctx, game);
  const wind = live ? game.windNotice : null;
  const gathering = wind !== null && wind.left === 0 && !game.blowing;
  for (const n of game.world.nuts) {
    const ripe = n.level === TOP_LEVEL ? clamp(n.age / HATCH_TIME) : 0;
    // ふく直前は、実が小さくふるえる
    const wobble = calm || !live ? 0 : ripe > 0 ? Math.sin(n.age * 55) * (1 + ripe * 2.5) : gathering ? Math.sin(game.time * 48 + n.x) * 1.4 : 0;
    drawNut(ctx, n.level, n.x + wobble, n.y, n.r, n.angle, ripe);
  }
  drawRings(ctx, game);
  const warning = live && game.warning;
  drawRim(ctx, warning, calm || blink(game.time, 2));
  drawBursts(ctx, game);
  for (const h of game.hatches) drawHatch(ctx, h);
  if (live && game.windPower > 0) drawWind(ctx, game.time, game.windDir, game.windPower, calm);
  ctx.restore();

  // 下を見ていても気づけるように、育つ順番のところにも北風を知らせる
  if (wind !== null) drawWindStrip(ctx, windStripText(game, wind.left), game.windDir, calm ? game.time * 0.4 : game.time, wind.left === 0);
  else drawOrder(ctx, game.best);
  drawTopBar(ctx, game.score, game.hiScore);
  drawNext(ctx, game.next);
  if (wind !== null) drawWindNotice(ctx, game.windDir, wind.left);
  if (game.phase !== 'result') drawCarrier(ctx, game, warning);
  if (game.visitor !== null) {
    drawVisitor(ctx, game.visitor, calm);
    if (game.phase !== 'result' && !cardShown(game)) {
      const s = game.visitor;
      // 出てきたとき・返事のときは少しはずませ、残り 1 回からは色を強める
      const since = s.mood === 'ask' ? s.t - CARD_UNTIL : s.t;
      const pop = calm || since < 0 ? 1 : 1 + 0.14 * (1 - ease(since / 0.35));
      drawRequest(ctx, s.want, requestText(game, s), pop, s.mood === 'ask' && game.visitLeft <= 1);
    }
  }
  if (warning) drawWarning(ctx, game);
  drawMessages(ctx, game);
}

/** 落ちる場所の真下への点線。実のうしろに床まで引き、どこで止まるかは示さない。 */
function drawGuide(ctx: Ctx, game: Game): void {
  if (game.event !== null || game.cancelling) return;
  const x = game.holdX;
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 8]);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(x, HOLD_Y + NUTS[game.holding]!.r + 6);
  ctx.lineTo(x, BOX.top - 4);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,80,40,0.4)';
  ctx.beginPath();
  ctx.moveTo(x, BOX.top + 6);
  ctx.lineTo(x, BOX.bottom - 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** さくらちゃんと、持っている実。 */
function drawCarrier(ctx: Ctx, game: Game, warning: boolean): void {
  const x = game.holdX;
  const y = HOLD_Y - game.carryR - 21;
  const base: SakuraOptions = { scale: 1.5, spread: 0.75, shadow: false };
  if (game.phase === 'ending') {
    // ひと息つく
    drawSakura(ctx, x, y, { ...base, spread: 0.3, eyes: 'closed' });
    return;
  }
  // 落とした直後は手ぶら。すぐに次の実を持つ
  const picked = clamp(1 - (game.cooldown - 0.12) / (DROP_COOLDOWN * 0.4));
  const look: SakuraOptions = game.blowing
    ? { eyes: 'squint', rotate: 0.2 * game.windDir }
    : warning
      ? { eyes: 'shock' }
      : game.chainShow !== null
        ? { eyes: 'happy', beakOpen: true }
        : { eyes: 'dot' };
  drawSakura(ctx, x, y, { ...base, spread: picked > 0 ? 0.75 : 0.4, ...look });
  if (picked > 0) drawNut(ctx, game.holding, x, HOLD_Y, NUTS[game.holding]!.r * (0.4 + 0.6 * picked));
}

/** お客さんがほしがっている種類の実すべてに付ける、桃色の点線の輪。リスにはどれか 1 つでよいので、1 つだけを目立たせない。 */
function drawRings(ctx: Ctx, game: Game): void {
  const s = game.visitor;
  if (s?.mood !== 'ask' || game.phase === 'result' || game.phase === 'ending') return;
  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 4;
  ctx.setLineDash([7, 5]);
  for (const nut of game.wanted) {
    ctx.beginPath();
    ctx.arc(nut.x, nut.y, nut.r + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawBubble(ctx: Ctx, x: number, y: number, w: number, h: number, tipX: number, tipY: number): void {
  const mid = x + w / 2;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mid - 6, y + h - 1);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(mid + 6, y + h - 1);
  ctx.fill();
  ctx.stroke();
  rr(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(mid - 5, y + h - 3, 10, 4);
}

/** 大きなお知らせが出ているか。もらいに行くとき（残り 0）と、すばこを隠したくないあふれそうなときは出さない。 */
function cardShown(game: Game): boolean {
  const s = game.visitor;
  return game.phase === 'playing' && s !== null && s.mood === 'ask' && s.t >= CARD_FROM && s.t < CARD_UNTIL && game.visitLeft > 0 && !game.warning;
}

function requestVars(game: Game, s: Visitor): Record<string, string | number> {
  return { name: tr(`nut${s.want}` as TextKey), n: num(giftPoints(s)), left: game.visitLeft };
}

/** お客さんのために何をすればよいか・どうなったか。いるあいだ、ずっと出す。 */
function requestText(game: Game, s: Visitor): string {
  const vars = requestVars(game, s);
  if (s.mood === 'happy') return s.who === 'risu' ? tr('squirrelThanks', vars) : tr('bearThanks', { count: s.gifts.length, n: num(giftPoints(s) * s.gifts.length) });
  if (s.mood === 'sad') return tr('squirrelSorry', vars);
  const keep = game.wanted.length > 0;
  const bear = s.who === 'kuma';
  if (game.visitLeft === 0) return tr(!keep ? 'squirrelMakeNow' : bear ? 'bearTakeNow' : 'squirrelKeepNow', vars);
  return tr(bear ? (keep ? 'bearTake' : 'bearMake') : keep ? 'squirrelKeep' : 'squirrelMake', vars);
}

/** こぐまが、かかえる実の場所（多いときは 5 つまで見せる）。 */
const HUG = [[-13, -7], [13, -7], [0, -6], [-7, -15], [7, -15]] as const;

function drawVisitor(ctx: Ctx, s: Visitor, calm: boolean): void {
  const ask = s.mood === 'ask';
  // 右から来て、右へ帰る
  const away = ask ? 1 - ease(s.t / 0.4) : ease((s.t - visitStay(s) + 0.4) / 0.4);
  const got = s.mood === 'happy' && s.t >= VISIT_TAKE_TIME;
  const mood = ask ? 'normal' : s.mood === 'sad' ? 'puzzled' : got ? 'happy' : 'normal';
  // もらったら、大きくなって、うれしくてはねる（動きを減らす設定では、小さくゆっくり）
  const joy = got ? ease((s.t - VISIT_TAKE_TIME) / 0.25) : 0;
  const scale = 0.95 + joy * 0.4;
  const x = VISITOR.x - joy * 6 + away * 62;
  const jump = got && away === 0 ? Math.abs(Math.sin((s.t - VISIT_TAKE_TIME) * (calm ? 4 : 9))) * (calm ? 4 : 11) : 0;
  const y = VISITOR.y - jump;
  drawAnimal(ctx, x, y, s.who, { scale, mood, shadow: jump === 0, hop: away > 0 && away < 1 ? away * 2 : 0 });
  if (got && s.who === 'risu') drawNut(ctx, s.want, x - 17 * scale, y - 16 * scale, 10 * scale);
  if (got && s.who === 'kuma') for (const [dx, dy] of HUG.slice(0, s.gifts.length)) drawNut(ctx, s.want, x + dx * scale, y + dy * scale, 6.5 * scale);
  if (!ask && !got) {
    // いくつももらうときは、少しずつずらして飛んでいく
    const gap = s.gifts.length > 1 ? 0.2 / (s.gifts.length - 1) : 0;
    const fly = s.gifts.length > 1 ? VISIT_TAKE_TIME - 0.2 : VISIT_TAKE_TIME;
    s.gifts.forEach((from, n) => {
      const k = clamp((s.t - n * gap) / fly);
      const r = NUTS[s.want]!.r * (1 - k) + 10 * k;
      drawNut(ctx, s.want, from.x + (x - 16 - from.x) * k, from.y + (VISITOR.y - 15 - from.y) * k - Math.sin(k * Math.PI) * 60, r, from.angle + k * 4);
    });
  }
  if (!ask || away > 0) return;
  // 書くのは、ほしい数だけ。残りの回数は、数とまちがえないよう上の 1 行に出す
  drawBubble(ctx, 430, 122, 44, 60, 448, 190);
  drawNutIcon(ctx, s.want, 452, 143, 15);
  text(ctx, tr(s.who === 'risu' ? 'squirrelOne' : 'bearAll'), 452, 170, 15, NUT_LINE, 'center', 38);
}

/** お礼の吹き出しの場所（すばこの右上。下を見ていても目に入る）。 */
const THANKS = { x: 262, y: 250, w: 150, h: 42 } as const;

function heart(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.9, y - r * 1.4, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.9, y - r * 1.4, x + r * 1.7, y - r * 0.1, x, y + r);
  ctx.fillStyle = '#ff7fa6';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** お礼。吹き出しと、お客さんのまわりと実のあった所からのぼるハート。 */
function drawThanks(ctx: Ctx, s: Visitor, calm: boolean): void {
  const t = s.t - VISIT_TAKE_TIME;
  const end = visitStay(s) - VISIT_TAKE_TIME - 0.4;
  const spots = [[VISITOR.x - 34, VISITOR.y - 30], [VISITOR.x + 14, VISITOR.y - 46], ...s.gifts.map((g) => [g.x, g.y] as const)] as const;
  // 実がいくつもあった所からも、1 つずつのぼらせる
  const hearts = spots.length * 3;
  for (let k = 0; k < hearts; k++) {
    const age = t - (k * 2) / hearts;
    if (age < 0 || age > 1.3) continue;
    const [x, y] = spots[k % spots.length]!;
    ctx.globalAlpha = Math.min(1, age / 0.12, (1.3 - age) / 0.4);
    heart(ctx, x + Math.sin(age * 4 + k * 2) * (calm ? 3 : 8), y - age * (calm ? 22 : 46), 7 + (k % 3) * 1.5);
  }
  ctx.globalAlpha = 1 - clamp((t - end) / 0.2);
  const pop = calm ? 1 : 1 + 0.2 * Math.sin(clamp(t / 0.3) * Math.PI);
  const { x, y, w, h } = THANKS;
  ctx.save();
  ctx.translate(x + w, y);
  ctx.scale(pop, pop);
  ctx.translate(-x - w, -y);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 4;
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();
  // 右上のお客さんへ向けた、とがったところ
  ctx.beginPath();
  ctx.moveTo(x + w - 34, y + 1);
  ctx.lineTo(x + w + 8, y - 19);
  ctx.lineTo(x + w - 14, y + 1);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(x + w - 33, y, 18, 5);
  text(ctx, tr(s.who === 'risu' ? 'squirrelSay' : 'bearSay'), x + w / 2, y + h / 2 + 1, 21, '#b02a58', 'center', w - 16);
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** あふれそうな実の、残り時間の輪。 */
function drawWarning(ctx: Ctx, game: Game): void {
  const nut = game.danger;
  if (nut === null) return;
  const left = clamp(1 - nut.over / OVERFLOW_TIME);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(nut.x, nut.y, nut.r + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#e2283c';
  ctx.beginPath();
  ctx.arc(nut.x, nut.y, nut.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
  ctx.stroke();
  // さくらちゃんと持っている実に重ならない側に出す
  outlinedText(ctx, tr('danger'), game.holdX < 240 ? 330 : 150, 200, 27, '#ffffff', '#c01f36', 170);
}

function windStripText(game: Game, left: number): string {
  if (left > 0) return tr('windStrip', { left });
  return tr(game.blowing ? 'windBlow' : 'windComing');
}

/** 風のすじ。[元の x, y, 長さ, 速さ]。前のほうから順に使い、強いほど数が増える。上から下まで散らす。 */
const WIND_LINES = [
  [80, 470, 120, 430],
  [330, 545, 100, 380],
  [210, 385, 130, 470],
  [20, 560, 110, 520],
  [400, 420, 90, 450],
  [140, 300, 130, 560],
  [290, 505, 140, 620],
  [70, 150, 90, 420],
  [290, 116, 100, 360],
  [360, 335, 110, 500],
  [40, 430, 150, 680],
  [250, 580, 120, 590],
  [270, 208, 90, 500],
  [180, 520, 110, 740]
] as const;

/** 風。空だけでなく、すばこの中の実の上にも流す。明るい実の上でも見えるよう、青いふちを付ける。 */
function drawWind(ctx: Ctx, t: number, dir: number, power: number, calm: boolean): void {
  ctx.save();
  if (dir < 0) {
    ctx.translate(480, 0);
    ctx.scale(-1, 1);
  }
  ctx.lineCap = 'round';
  ctx.globalAlpha = Math.min(1, 0.3 + power * 0.7);
  // すじは 1 本ずつではなく、まとめて 1 回で描く（雪のつぶも同じ）
  ctx.beginPath();
  const count = Math.round(WIND_LINES.length * Math.min(1, power * 1.1));
  for (const [x0, y, w, speed] of WIND_LINES.slice(0, count)) {
    // 動きを減らす設定でも、止まった絵では風に見えないので、ゆっくり流す
    const x = ((x0 + 150 + t * speed * (calm ? 0.25 : 1)) % 700) - 150;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w * 0.5, y - 9, x + w, y);
    ctx.quadraticCurveTo(x + w + 13, y + 6, x + w + 5, y + 13);
  }
  ctx.strokeStyle = 'rgba(63,140,196,0.75)';
  ctx.lineWidth = 3 + power * 4;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5 + power * 2;
  ctx.stroke();
  // 強いときは、雪のつぶも横へ飛ばす
  if (power > 0.6 && !calm) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(63,140,196,0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = 0; k < 26; k++) {
      const x = ((k * 97 + t * (560 + (k % 5) * 70)) % 520) - 20;
      const y = 250 + ((k * 61) % 340) + Math.sin(t * 9 + k) * 6;
      const r = 2.4 + (k % 3);
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function burst(ctx: Ctx, x: number, y: number, r: number, n: number, k: number): void {
  ctx.save();
  ctx.globalAlpha = 1 - k;
  ctx.strokeStyle = '#fff3b8';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const from = r + k * 12;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * from, y + Math.sin(a) * from);
    ctx.lineTo(x + Math.cos(a) * (from + 14), y + Math.sin(a) * (from + 14));
    ctx.stroke();
  }
  ctx.restore();
}

/** くっついた瞬間の、光のはじけ。 */
function drawBursts(ctx: Ctx, game: Game): void {
  for (const p of game.pops) {
    if (p.x > BOX.right - 21 || p.t >= 0.35) continue;
    burst(ctx, p.x, p.y, NUTS[p.level]!.r + 6, 6 + p.level, p.t / 0.35);
  }
}

/** 半分に割れた実と、飛び出すなかま。 */
function drawHatch(ctx: Ctx, h: Hatch): void {
  const R = NUTS[TOP_LEVEL]!.r;
  const open = ease(h.t / 0.5);
  if (h.t < 0.7) {
    ctx.save();
    ctx.globalAlpha = 1 - clamp((h.t - 0.3) / 0.4);
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 34 * open, 0);
      ctx.rotate(s * 0.3 * open);
      ctx.beginPath();
      ctx.rect(s < 0 ? -R - 4 : 0, -R - 4, R + 4, (R + 4) * 2);
      ctx.clip();
      drawNut(ctx, TOP_LEVEL, 0, 0);
      ctx.restore();
    }
    ctx.restore();
    burst(ctx, h.x, h.y, R + 8, 18, clamp(h.t / 0.7));
  }
  // 飛び出して、にっこりして、上へ帰っていく
  const gone = clamp((h.t - HATCH_SHOW + 0.4) / 0.4);
  const jump = Math.sin(clamp(h.t / 0.55) * Math.PI) * 46;
  drawAnimal(ctx, h.x, h.y + 26 - jump - gone * 70, h.friend, { scale: 0.7 + 1.3 * open, mood: 'happy', shadow: false, alpha: 1 - gone });
}

/** 知らせの文字の場所取り。先に置いたものと重なるときは、その下へずらす。 */
class Labels {
  private readonly used: { x: number; y: number; w: number; h: number }[] = [];

  constructor(private readonly ctx: Ctx) {}

  /** 左上 x・y の板の場所を、先に取っておく。 */
  reserve(x: number, y: number, w: number, h: number): void {
    this.used.push({ x: x + w / 2, y, w, h });
  }

  /** 中心 x・y に置く文字の、重ならない y。rise は、このあと上へ動く分。 */
  place(s: string, x: number, y: number, size: number, maxWidth: number, rise = 0): number {
    const w = Math.min(maxWidth, textWidth(this.ctx, s, size)) + 12;
    const h = size * 1.15 + rise;
    // 上から順に見れば、ずらした先でも重ならない
    for (const u of [...this.used].sort((a, b) => a.y - b.y)) {
      const top = y - rise / 2 - h / 2;
      if (Math.abs(u.x - x) * 2 < u.w + w && top < u.y + u.h && top + h > u.y) y = u.y + u.h + h / 2 + rise / 2;
    }
    this.used.push({ x, y: y - rise / 2 - h / 2, w, h });
    return y;
  }
}

/** 説明・知らせ・点。大事なものから順に場所を取る。 */
function drawMessages(ctx: Ctx, game: Game): void {
  if (game.phase === 'result') return;
  const labels = new Labels(ctx);

  if (cardShown(game)) {
    const s = game.visitor!;
    const vars = requestVars(game, s);
    ctx.globalAlpha = clamp((s.t - CARD_FROM) / 0.15) * (1 - clamp((s.t - CARD_UNTIL + 0.2) / 0.2));
    const have = game.wanted.length > 0;
    if (s.who === 'risu') drawRequestCard(ctx, s.who, s.want, tr('squirrelWants', vars), tr(have ? 'squirrelKeepLong' : 'squirrelMakeLong', vars), tr('squirrelGift', vars));
    else drawRequestCard(ctx, s.who, s.want, tr('bearWants', vars), tr(have ? 'bearTakeLong' : 'bearMakeLong', vars), tr('bearGift', vars));
    ctx.globalAlpha = 1;
    labels.reserve(REQUEST_CARD.x, REQUEST_CARD.y, REQUEST_CARD.w, REQUEST_CARD.h);
  }

  const guest = game.visitor;
  if (game.phase === 'playing' && guest?.mood === 'happy' && guest.t >= VISIT_TAKE_TIME && !game.warning) {
    drawThanks(ctx, guest, prefersReducedMotion());
    labels.reserve(THANKS.x, THANKS.y, THANKS.w, THANKS.h);
  }

  const notice = game.windNotice;
  if (game.phase === 'playing' && notice !== null && !game.warning) {
    if (notice.left === 0 && !game.blowing) {
      const s = tr('windComing');
      outlinedText(ctx, s, 240, labels.place(s, 240, 440, 36, 340), 36, '#ffffff', '#1f6fa8', 340);
    } else if (notice.left > 0 && game.windCard !== null) {
      const t = game.windCard;
      ctx.globalAlpha = clamp(t / 0.15) * (1 - clamp((t - WIND_CARD_TIME + 0.2) / 0.2));
      drawWindCard(ctx, tr('windSoon'), tr(game.windDir > 0 ? 'windRight' : 'windLeft', { left: notice.left }), game.windDir);
      ctx.globalAlpha = 1;
      labels.reserve(WIND_CARD.x, WIND_CARD.y, WIND_CARD.w, WIND_CARD.h);
    }
  }

  let tip: string | null = null;
  if (game.phase === 'playing') {
    if (game.showHowTo) tip = isTouchDevice() ? tr('dropTouch') : tr('dropPc');
  }
  if (tip !== null) {
    labels.place(tip, 240, TIP_Y, 28, 340);
    drawTip(ctx, tip, TIP_Y);
  }

  const b = game.banners[0];
  if (b !== undefined) {
    const goal = b.banner.kind === 'goal';
    const s = b.banner.kind === 'goal' ? tr('overGoal') : tr('friendCame', { name: tr(b.banner.friend) });
    const size = goal ? 34 : 25;
    ctx.globalAlpha = clamp(b.t / 0.12) * (1 - clamp((b.t - BANNER_TIME + 0.3) / 0.3));
    outlinedText(ctx, s, 240, labels.place(s, 240, 312, size, 340), size, '#fff3b8', '#8a2f52', 340);
  }

  for (const h of game.hatches) {
    const s = `+${num(FRIEND_POINTS)}`;
    ctx.globalAlpha = 1 - clamp((h.t - HATCH_SHOW + 0.4) / 0.4);
    outlinedText(ctx, s, h.x, labels.place(s, h.x, h.y + 62, 28, 160), 28, '#ffffff', '#8a2f52', 160);
  }

  const c = game.chainShow;
  if (c !== null) {
    const s = tr('chain', { n: c.n });
    const x = clamp(c.x, 160, 320);
    const y = labels.place(s, x, clamp(c.y - 26, 286, 560), 32, 220);
    ctx.globalAlpha = 1 - clamp((c.t - 0.8) / 0.3);
    outlinedText(ctx, s, x, y, 32 * (0.7 + 0.3 * ease(c.t / 0.15)), '#fff3b8', '#8a2f52', 220);
  }

  // くっついた場所に出す点。新しいものほど先に置く
  for (const p of [...game.pops].reverse()) {
    const k = p.t / POP_TIME;
    const s = p.times > 1 ? `${num(p.points)} × ${p.times}` : `+${num(p.points)}`;
    const x = clamp(p.x, 100, 400);
    const size = Math.min(26, 13 + p.level * 1.6);
    ctx.globalAlpha = 1 - clamp((k - 0.6) / 0.4);
    outlinedText(ctx, s, x, labels.place(s, x, p.y, size, 150, POP_RISE) - POP_RISE * ease(k), size, '#ffffff', '#3c3f8c', 150);
  }
  ctx.globalAlpha = 1;
}

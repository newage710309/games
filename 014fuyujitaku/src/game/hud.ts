// 上の帯、左右の小さな欄（きたかぜ・つぎ）、育つ順番、1 行の説明。
import { t as tr } from '../i18n';
import { TOP_BAR_H, WIDTH } from './constants';
import { daysOf, type Visitor } from './game';
import { drawAnimal } from './guests';
import { drawNutIcon } from './nuts';
import { GOAL_DAYS, NUTS, TOP_LEVEL } from './tuning';
import { COLOR, num, rr, text, textWidth } from './ui';

type Ctx = CanvasRenderingContext2D;

/** 0〜1 の棒グラフ。 */
export function drawGauge(ctx: Ctx, x: number, y: number, w: number, h: number, rate: number): void {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = COLOR.panelBorder;
  ctx.fill();
  if (rate <= 0) return;
  rr(ctx, x, y, Math.max(h, w * Math.min(1, rate)), h, h / 2);
  ctx.fillStyle = COLOR.accent;
  ctx.fill();
}

export function drawTopBar(ctx: Ctx, score: number, hiScore: number): void {
  ctx.fillStyle = 'rgba(10,18,38,0.86)';
  ctx.fillRect(0, 0, WIDTH, TOP_BAR_H);
  rr(ctx, 8, 8, 38, 36, 8);
  ctx.fillStyle = COLOR.panel;
  ctx.fill();
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(20, 18, 5, 16);
  ctx.fillRect(29, 18, 5, 16);
  text(ctx, tr('score'), 58, 15, 12, COLOR.muted, 'left');
  text(ctx, num(score), 58, 35, 22, '#ffffff', 'left', 110);
  const days = daysOf(score);
  text(ctx, tr('days', { n: num(days) }), 246, 17, 14, COLOR.pink, 'center', 140);
  drawGauge(ctx, 176, 30, 140, 10, days / GOAL_DAYS);
  text(ctx, tr('hiScore'), 470, 15, 12, COLOR.muted, 'right');
  text(ctx, num(Math.max(hiScore, score)), 470, 35, 17, COLOR.ink, 'right', 140);
}

function sidePanel(ctx: Ctx, x: number, label: string): void {
  rr(ctx, x, 58, 46, 58, 10);
  ctx.fillStyle = 'rgba(10,18,38,0.8)';
  ctx.fill();
  ctx.strokeStyle = COLOR.panelBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, x + 23, 69, 12, COLOR.ink, 'center', 42);
}

export function drawNext(ctx: Ctx, level: number): void {
  sidePanel(ctx, 428, tr('next'));
  drawNutIcon(ctx, level, 451, 96, Math.min(17, NUTS[level]!.r * 0.75));
}

function arrow(ctx: Ctx, x: number, y: number, dir: number, size: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + dir * size, y);
  ctx.lineTo(x, y - size * 0.75);
  ctx.lineTo(x, y - size * 0.28);
  ctx.lineTo(x - dir * size, y - size * 0.28);
  ctx.lineTo(x - dir * size, y + size * 0.28);
  ctx.lineTo(x, y + size * 0.28);
  ctx.lineTo(x, y + size * 0.75);
  ctx.fill();
}

/** 北風の予告。left は残りの数（0 なら、もうすぐふく・ふいている）。 */
export function drawWindNotice(ctx: Ctx, dir: number, left: number): void {
  sidePanel(ctx, 6, tr('wind'));
  if (left === 0) {
    arrow(ctx, 29, 95, dir, 15, '#9fd8ff');
    return;
  }
  arrow(ctx, 29, 86, dir, 11, '#9fd8ff');
  text(ctx, tr('left', { n: left }), 29, 106, 12, '#ffffff', 'center', 42);
}

/** 実の育つ順番。まだ育てていない実はうすくする。 */
export function drawOrder(ctx: Ctx, best: number): void {
  ctx.fillStyle = 'rgba(10,18,38,0.72)';
  rr(ctx, 60, 608, 360, 29, 14);
  ctx.fill();
  for (let lv = 1; lv <= TOP_LEVEL; lv++) {
    const x = 84 + (lv - 1) * 44.6;
    ctx.globalAlpha = lv <= best ? 1 : 0.4;
    drawNutIcon(ctx, lv, x, 622.5, 11.5);
    ctx.globalAlpha = 1;
    if (lv < TOP_LEVEL) text(ctx, '›', x + 22, 621, 16, COLOR.muted);
  }
}

/** 1 行の説明（すばこの口のすぐ下）。 */
export function drawTip(ctx: Ctx, s: string, y = 262): void {
  const w = Math.min(340, textWidth(ctx, s, 17) + 32);
  rr(ctx, WIDTH / 2 - w / 2, y - 17, w, 34, 17);
  ctx.fillStyle = 'rgba(10,18,38,0.86)';
  ctx.fill();
  text(ctx, s, WIDTH / 2, y, 17, '#ffffff', 'center', w - 24);
}

/** 画面のいちばん下の、北風の知らせ（予告からふき終わるまで、育つ順番の代わりに出す）。 */
export function drawWindStrip(ctx: Ctx, s: string, dir: number, t: number, strong: boolean): void {
  rr(ctx, 46, 606, 388, 32, 16);
  ctx.fillStyle = strong ? '#8fd4ff' : '#eaf7ff';
  ctx.fill();
  ctx.strokeStyle = '#3f8cc4';
  ctx.lineWidth = 3;
  ctx.stroke();
  // 両はしの矢印を、ふく向きへ流す
  const slide = ((t * 26) % 14) * dir;
  ctx.save();
  rr(ctx, 50, 608, 380, 28, 14);
  ctx.clip();
  for (const x of [66, 80, 94, 386, 400, 414]) arrow(ctx, x + slide - 7 * dir, 622, dir, 7, '#3f8cc4');
  ctx.restore();
  text(ctx, s, WIDTH / 2, 623, 18, '#1d3f63', 'center', 250);
}

/** 北風の予告の、大きなお知らせの場所。 */
export const WIND_CARD = { x: 68, y: 240, w: 344, h: 78 } as const;

export function drawWindCard(ctx: Ctx, title: string, todo: string, dir: number): void {
  const { x, y, w, h } = WIND_CARD;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = '#eaf7ff';
  ctx.fill();
  ctx.strokeStyle = '#3f8cc4';
  ctx.lineWidth = 5;
  ctx.stroke();
  arrow(ctx, x + 38, y + h / 2, dir, 22, '#3f8cc4');
  text(ctx, title, x + 72, y + 26, 20, '#1d3f63', 'left', w - 84);
  text(ctx, todo, x + 72, y + 53, 17, '#1f6fa8', 'left', w - 84);
}

/** リス・こぐまのおねだり。上の帯のすぐ下（きたかぜとつぎの欄のあいだ）に出す。pop は大きさ、hot は残りわずかのときの強い色。 */
export function drawRequest(ctx: Ctx, level: number, s: string, pop = 1, hot = false): void {
  const w = Math.min(364, textWidth(ctx, s, 18) + 54);
  ctx.save();
  ctx.translate(WIDTH / 2, 72);
  ctx.scale(pop, pop);
  rr(ctx, -w / 2, -16, w, 32, 16);
  ctx.fillStyle = hot ? '#ffc2d4' : '#fff8ec';
  ctx.fill();
  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  drawNutIcon(ctx, level, -w / 2 + 19, 0, 12);
  text(ctx, s, -w / 2 + 37, 1, 18, '#4a2f26', 'left', w - 50);
  ctx.restore();
}

/** お客さんが来たときの大きなお知らせの場所（すばこの口のすぐ下）。 */
export const REQUEST_CARD = { x: 68, y: 240, w: 344, h: 104 } as const;

export function drawRequestCard(ctx: Ctx, who: Visitor['who'], level: number, title: string, todo: string, gift: string): void {
  const { x, y, w, h } = REQUEST_CARD;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = '#fff8ec';
  ctx.fill();
  ctx.strokeStyle = COLOR.accent;
  ctx.lineWidth = 5;
  ctx.stroke();
  drawAnimal(ctx, x + 32, y + 80, who, { scale: 1.2, shadow: false });
  drawNutIcon(ctx, level, x + 88, y + 26, 14);
  text(ctx, title, x + 108, y + 27, 19, '#4a2f26', 'left', w - 120);
  text(ctx, todo, x + 76, y + 56, 18, '#b02a58', 'left', w - 88);
  text(ctx, gift, x + 76, y + 82, 16, '#4a2f26', 'left', w - 88);
}

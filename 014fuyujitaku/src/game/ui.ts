// 画面の描画で共通に使う色・文字・図形。
import { i18n } from '../i18n';
import { WIDTH } from './constants';
import type { Button } from './game';

export const FONT = '"Hiragino Kaku Gothic ProN", "Yu Gothic UI", Meiryo, system-ui, sans-serif';

export const COLOR = {
  bg: '#0b1428',
  hud: '#0a1226',
  ink: '#e8f2ff',
  muted: '#8fa5ce',
  pink: '#f8c3d2',
  accent: '#f283a8',
  panel: '#1a2540',
  panelBorder: '#2a3c68'
} as const;

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/** 1 秒に hz 回の点滅（true の間だけ描く）。 */
export const blink = (t: number, hz = 1.6): boolean => Math.floor(t * hz * 2) % 2 === 0;

/** 最大の幅をこえるときは、文字を縮める（言語で長さが変わるので、実際の幅を測る）。 */
function shrink(ctx: CanvasRenderingContext2D, s: string, size: number, maxWidth: number): void {
  const w = ctx.measureText(s).width;
  if (w > maxWidth) ctx.font = `bold ${(size * maxWidth) / w}px ${FONT}`;
}

/** 太字で書いたときの幅。 */
export function textWidth(ctx: CanvasRenderingContext2D, s: string, size: number): number {
  ctx.font = `bold ${size}px ${FONT}`;
  return ctx.measureText(s).width;
}

/** 数を、今の言語の桁区切りにする。 */
export const num = (n: number): string => n.toLocaleString(i18n.lang === 'en' ? 'en-US' : 'ja-JP');

export function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'center',
  maxWidth = Infinity
): void {
  ctx.font = `bold ${size}px ${FONT}`;
  shrink(ctx, s, size, maxWidth);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

/** 縁取りつきの文字（明るい盤面の上でも読めるように）。 */
export function outlinedText(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  outline = '#1a2b4a',
  maxWidth = Infinity
): void {
  ctx.font = `bold ${size}px ${FONT}`;
  shrink(ctx, s, size, maxWidth);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(3, size * 0.22);
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** ゆっくり降る雪（乱数を使わず、毎フレーム同じ式で位置を決める）。 */
export function drawSnowfall(ctx: CanvasRenderingContext2D, t: number, bottom: number, n = 46): void {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  // まとめて 1 回で塗る
  ctx.beginPath();
  for (let k = 0; k < n; k++) {
    const speed = 18 + (k % 5) * 7;
    const x = ((((k * 83.7 + Math.sin(t * 0.8 + k) * 14) % WIDTH) + WIDTH) % WIDTH);
    const y = ((((k * 47.3 + t * speed) % bottom) + bottom) % bottom);
    const r = 1.2 + (k % 3) * 0.8;
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fill();
}

export function drawButton(ctx: CanvasRenderingContext2D, s: string, b: Button, main: boolean): void {
  rr(ctx, b.x, b.y, b.w, b.h, b.h / 2);
  ctx.fillStyle = main ? COLOR.accent : COLOR.panel;
  ctx.fill();
  ctx.strokeStyle = main ? '#ffd3e0' : '#4f6aa8';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, s, b.x + b.w / 2, b.y + b.h / 2 + 1, main ? 21 : 17, main ? '#3a1022' : COLOR.ink, 'center', b.w - 24);
}

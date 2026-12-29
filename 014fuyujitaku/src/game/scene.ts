// 背景（雪の夜の森）と、内側が見えるすばこ。
import { BOX, HEIGHT, WIDTH } from './constants';
import { NUT_LINE } from './nuts';
import { drawSnowfall } from './ui';

type Ctx = CanvasRenderingContext2D;

const WOOD = '#9a6b43';
/** 木の x と高さ。 */
const TREES: readonly (readonly [number, number])[] = [
  [18, 250],
  [458, 280],
  [130, 190],
  [355, 200],
  [245, 160]
];

function tree(ctx: Ctx, x: number, y: number, h: number): void {
  ctx.fillStyle = '#1b3350';
  for (let k = 0; k < 3; k++) {
    const w = h * (0.2 + k * 0.09);
    const top = y - h + k * h * 0.24;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + w, top + h * 0.46);
    ctx.lineTo(x - w, top + h * 0.46);
    ctx.fill();
  }
}

/** 動かない背景の控え。毎コマ描かなくてすむように、画面の大きさごとに 1 度だけ描く。 */
let still: HTMLCanvasElement | null = null;

export function drawBackground(ctx: Ctx, t: number): void {
  const scale = ctx.getTransform().a;
  const w = Math.round(WIDTH * scale);
  const h = Math.round(HEIGHT * scale);
  if (still === null || still.width !== w || still.height !== h) {
    const image = document.createElement('canvas');
    image.width = w;
    image.height = h;
    const c = image.getContext('2d', { alpha: false });
    if (c !== null) {
      c.scale(w / WIDTH, h / HEIGHT);
      paintBackground(c);
      still = image;
    }
  }
  if (still === null) paintBackground(ctx);
  else ctx.drawImage(still, 0, 0, WIDTH, HEIGHT);
  drawSnowfall(ctx, t, 600, 34);
}

function paintBackground(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  g.addColorStop(0, '#16224a');
  g.addColorStop(0.55, '#4a639f');
  g.addColorStop(1, '#8fa8d4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = 'rgba(255,244,205,0.9)';
  ctx.beginPath();
  ctx.arc(92, 150, 24, 0, Math.PI * 2);
  ctx.fill();
  for (const [x, h] of TREES) tree(ctx, x, 470, h);
  ctx.fillStyle = '#e6eff8';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.quadraticCurveTo(120, 440, 240, 462);
  ctx.quadraticCurveTo(370, 484, WIDTH, 452);
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.lineTo(0, HEIGHT);
  ctx.fill();
}

export function drawBox(ctx: Ctx): void {
  const { left, right, top, bottom } = BOX;
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, '#f7ead0');
  g.addColorStop(1, '#ead2a4');
  ctx.fillStyle = g;
  ctx.fillRect(left, top, right - left, bottom - top);
  ctx.strokeStyle = 'rgba(170,125,70,0.2)';
  ctx.lineWidth = 2;
  for (let y = top + 45; y < bottom; y += 45) {
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
  }
  ctx.fillStyle = WOOD;
  ctx.strokeStyle = NUT_LINE;
  for (const [x, y, w, h] of [
    [left - 16, top, 16, bottom - top + 12],
    [right, top, 16, bottom - top + 12],
    [left - 16, bottom, right - left + 32, 13]
  ] as const) {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
  }
  // 壁の上の雪
  ctx.fillStyle = '#ffffff';
  for (const x of [left - 8, right + 8]) {
    ctx.beginPath();
    ctx.ellipse(x, top, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** あふれる線。danger のときは赤く、bright で明るさを切りかえる（点滅用）。 */
export function drawRim(ctx: Ctx, danger: boolean, bright = true): void {
  ctx.setLineDash([9, 7]);
  ctx.strokeStyle = !danger ? 'rgba(255,255,255,0.75)' : bright ? '#e2283c' : 'rgba(226,40,60,0.35)';
  ctx.lineWidth = danger ? 4 : 2;
  ctx.beginPath();
  ctx.moveTo(BOX.left + 4, BOX.top);
  ctx.lineTo(BOX.right - 4, BOX.top);
  ctx.stroke();
  ctx.setLineDash([]);
}

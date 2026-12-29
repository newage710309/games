// 木の実の絵。当たり判定はどれも円で、絵も円からほとんどはみ出さない。顔は付けない。
import { WIDTH } from './constants';
import { drawSakuraFlower } from './sakura';
import { NUTS } from './tuning';

/** くるみのしわ（右半分。左は裏返し）：始点・曲がり・終点。 */
const WRINKLES: readonly (readonly [number, number, number, number, number, number])[] = [
  [0.2, -0.7, 0.55, -0.6, 0.6, -0.3],
  [0.22, -0.3, 0.5, -0.25, 0.42, 0.05],
  [0.75, -0.2, 0.62, 0.05, 0.8, 0.3],
  [0.2, 0.2, 0.55, 0.25, 0.48, 0.55],
  [0.18, 0.65, 0.35, 0.6, 0.45, 0.8]
];
/** ふゆごもりの実の花：x・y・大きさ。 */
const FLOWERS: readonly (readonly [number, number, number])[] = [
  [0, 0.3, 0.2],
  [-0.62, 0.12, 0.12],
  [0.62, 0.12, 0.12],
  [-0.3, 0.72, 0.1],
  [0.32, 0.72, 0.1]
];
/** ひびの曲がり角。 */
const CRACK: readonly (readonly [number, number])[] = [
  [0.12, -0.22],
  [-0.12, 0.02],
  [0.14, 0.26],
  [-0.06, 0.5],
  [0.08, 0.8]
];

export const NUT_LINE = '#4a2f26';

function ball(ctx: CanvasRenderingContext2D, light: string, base: string, dark: string): void {
  const g = ctx.createRadialGradient(-0.35, -0.4, 0.05, 0, 0, 1.05);
  g.addColorStop(0, light);
  g.addColorStop(0.5, base);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
}

/** 1 つの実を、(0,0) を中心に半径 r で描く。crack = 0..1 はふゆごもりの実のひび。 */
function paintNut(ctx: CanvasRenderingContext2D, lv: number, r: number, crack = 0): void {
  ctx.save();
  ctx.scale(r, r);
  ctx.lineCap = ctx.lineJoin = 'round';
  const px = 1 / r;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.clip();
  if (lv === 1) {
    ball(ctx, '#ff9a80', '#e2382f', '#a81d26');
    ctx.fillStyle = '#5a1a1c';
    star(ctx, 0, 0.62, 0.26);
  } else if (lv === 2) {
    ball(ctx, '#ffdf94', '#dca03c', '#a8691f');
    ctx.fillStyle = '#6b452b';
    ctx.beginPath();
    ctx.moveTo(-1.1, -0.18);
    ctx.quadraticCurveTo(0, 0.12, 1.1, -0.18);
    ctx.lineTo(1.1, -1.1);
    ctx.lineTo(-1.1, -1.1);
    ctx.fill();
    ctx.strokeStyle = '#a07650';
    ctx.lineWidth = 0.06;
    for (let k = -4; k <= 4; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 0.28, -1);
      ctx.lineTo(k * 0.28 + 0.5, 0);
      ctx.moveTo(k * 0.28, -1);
      ctx.lineTo(k * 0.28 - 0.5, 0);
      ctx.globalAlpha = 0.55;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#dca03c';
    ctx.beginPath();
    ctx.moveTo(-1.1, -0.18);
    ctx.quadraticCurveTo(0, 0.12, 1.1, -0.18);
    ctx.lineTo(1.1, 0.12);
    ctx.quadraticCurveTo(0, 0.4, -1.1, 0.12);
    ctx.fill();
  } else if (lv === 3) {
    ball(ctx, '#d8ec8e', '#86b545', '#4f7c2c');
    // すべすべの皮に、小さな点と、ひげのような花のあと（しま模様は付けない）
    ctx.fillStyle = 'rgba(70,95,35,0.4)';
    for (let k = 0; k < 22; k++) {
      const a = k * 2.399963;
      const d = Math.sqrt((k + 0.5) / 22) * 0.86;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 0.06;
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, -0.62);
      ctx.lineTo(Math.cos(a) * 0.24, -0.62 + Math.sin(a) * 0.18);
      ctx.stroke();
    }
  } else if (lv === 4) {
    ball(ctx, '#f0d3a2', '#cfa068', '#9a6d3e');
    ctx.strokeStyle = 'rgba(105,66,34,0.7)';
    ctx.lineWidth = 0.055;
    for (const s of [-1, 1]) {
      for (const [ax, ay, bx, by, cx2, cy2] of WRINKLES) {
        ctx.beginPath();
        ctx.moveTo(s * ax, ay);
        ctx.quadraticCurveTo(s * bx, by, s * cx2, cy2);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = '#7a4c28';
    ctx.lineWidth = 0.1;
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.quadraticCurveTo(0.12, 0, 0, 1);
    ctx.stroke();
  } else if (lv === 5) {
    ball(ctx, '#c8704a', '#7e3323', '#4e1c18');
    ctx.fillStyle = '#d9b182';
    ctx.beginPath();
    ctx.ellipse(0, 1.02, 1.05, 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,75,40,0.6)';
    ctx.lineWidth = 0.03;
    for (let k = -4; k <= 4; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 0.18, 0.68 + Math.abs(k) * 0.02);
      ctx.lineTo(k * 0.18, 0.82 + Math.abs(k) * 0.02);
      ctx.stroke();
    }
    ctx.fillStyle = '#e6cda4';
    ctx.beginPath();
    ctx.moveTo(-0.16, -0.8);
    ctx.lineTo(0, -1.05);
    ctx.lineTo(0.16, -0.8);
    ctx.quadraticCurveTo(0, -0.7, -0.16, -0.8);
    ctx.fill();
  } else if (lv === 6) {
    ball(ctx, '#ffd9a0', '#ff9a4d', '#e0652e');
    ctx.strokeStyle = 'rgba(190,75,30,0.5)';
    ctx.lineWidth = 0.04;
    for (const k of [-1.35, -0.62, 0, 0.62, 1.35]) {
      ctx.beginPath();
      ctx.moveTo(0, -0.95);
      ctx.quadraticCurveTo(k * 1.1, 0, 0, 0.98);
      ctx.stroke();
    }
    // 中の実が、ほんのり光って見える
    const g = ctx.createRadialGradient(0, 0.22, 0.05, 0, 0.22, 0.5);
    g.addColorStop(0, 'rgba(255,246,190,0.95)');
    g.addColorStop(1, 'rgba(255,246,190,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    for (let k = 0; k < 5; k++) leaf(ctx, 0, -0.82, 0.55, 0.17, 0.12 + k * 0.725, k % 2 ? '#9fcf86' : '#82bd72');
  } else if (lv === 7) {
    ball(ctx, '#c3cbff', '#7c86dc', '#4a4fa3');
    // 白い粉をふいた、やわらかい明るさ
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(-0.1, 0.3, 0.72, 0.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // 星の形のくぼみ
    ctx.fillStyle = '#3c3f8c';
    ctx.strokeStyle = '#a9b2f5';
    ctx.lineWidth = 0.07;
    star(ctx, 0.08, -0.3, 0.42);
    ctx.stroke();
    leaf(ctx, 0.1, -0.86, 0.72, 0.24, 0.35, '#a3d48c');
    leaf(ctx, -0.06, -0.86, 0.72, 0.24, Math.PI - 0.35, '#86c078');
  } else {
    ball(ctx, '#fff1f3', '#f4a9bf', '#c9658a');
    ctx.strokeStyle = 'rgba(255,226,140,0.95)';
    ctx.lineWidth = 0.05;
    for (const k of [-1.3, -0.55, 0.55, 1.3]) {
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(k * 1.05, 0, 0, 1);
      ctx.stroke();
    }
    for (const [fx, fy, fr] of FLOWERS) {
      drawSakuraFlower(ctx, fx, fy, fr, 0.2, false);
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-1.1, -0.42);
    for (let k = 0; k < 6; k++) ctx.quadraticCurveTo(-0.92 + k * 0.37, -0.16 - (k % 2) * 0.14, -0.73 + k * 0.37, -0.46);
    ctx.lineTo(1.1, -1.1);
    ctx.lineTo(-1.1, -1.1);
    ctx.fill();
    if (crack > 0) {
      ctx.strokeStyle = '#7a2f4c';
      ctx.lineWidth = 0.045;
      ctx.beginPath();
      ctx.moveTo(-0.08, -0.45);
      for (const [cx3, cy3] of CRACK.slice(0, Math.ceil(crack * 5))) ctx.lineTo(cx3, cy3);
      ctx.stroke();
    }
  }
  // つや
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(-0.46, -0.42, 0.2, 0.11, -0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = NUT_LINE;
  ctx.lineWidth = Math.max(1.6, r * 0.035) * px;
  ctx.beginPath();
  ctx.arc(0, 0, 1 - 0.8 * px, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const leaf = (ctx: CanvasRenderingContext2D, x: number, y: number, len: number, wid: number, rot: number, fill: string): void => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = '#4f7a4a';
  ctx.lineWidth = 0.03;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(len * 0.12, 0);
  ctx.lineTo(len * 0.8, 0);
  ctx.stroke();
  ctx.restore();
};

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const q = k % 2 ? r * 0.42 : r;
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.fill();
}

/** 描いた実の控え。毎回グラデーションから描くと、実が増えたときに重いため。 */
interface Sprite {
  readonly image: HTMLCanvasElement;
  readonly px: number;
}
/** すばこの中の実（段階ごと）と、「つぎ」や順番の列などの小さな絵（段階と大きさごと）。 */
const cache = new Map<string, Sprite>();
const MARGIN = 2;

function sprite(ctx: CanvasRenderingContext2D, key: string, lv: number, r: number): Sprite | null {
  // 大きさは画面の倍率だけで決める。今の変形から求めると、回したときのわずかな計算の誤差で変わり、毎コマ作り直してしまう
  const px = Math.ceil(((r + MARGIN) * ctx.canvas.width) / WIDTH) * 2;
  const old = cache.get(key);
  if (old?.px === px) return old;
  const image = document.createElement('canvas');
  image.width = image.height = px;
  const c = image.getContext('2d');
  if (c === null) return null;
  c.translate(px / 2, px / 2);
  c.scale(px / 2 / (r + MARGIN), px / 2 / (r + MARGIN));
  paintNut(c, lv, r);
  const made = { image, px };
  cache.set(key, made);
  return made;
}

/** 木の実を描く。crack = 0..1 はふゆごもりの実のひび。 */
export function drawNut(ctx: CanvasRenderingContext2D, lv: number, x: number, y: number, r = NUTS[lv]!.r, angle = 0, crack = 0): void {
  const full = NUTS[lv]!.r;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // 小さくなっていく途中とひびの入った実は、線の太さが変わるのでじかに描く
  const made = crack === 0 && r >= full * 0.65 ? sprite(ctx, `${lv}`, lv, full) : null;
  if (made === null) paintNut(ctx, lv, r, crack);
  else {
    const half = ((full + MARGIN) * r) / full;
    ctx.drawImage(made.image, -half, -half, half * 2, half * 2);
  }
  ctx.restore();
}

/** いつも同じ大きさで出す、小さな実の絵（「つぎ」・順番の列・知らせなど）。 */
export function drawNutIcon(ctx: CanvasRenderingContext2D, lv: number, x: number, y: number, r: number): void {
  const made = sprite(ctx, `${lv}/${r}`, lv, r);
  if (made === null) return drawNut(ctx, lv, x, y, r);
  const half = r + MARGIN;
  ctx.drawImage(made.image, x - half, y - half, half * 2, half * 2);
}

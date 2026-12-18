// 申請用動画のための、画面の形の差しかえ。src/ のファイルは書きかえず、読みこむときにだけ行う（shared/tools/recording-build.mjs）。
// WIDTH・HEIGHT とゲームの座標は変えない。480×640 の画面を中央に置き、空・森・雪・道・旗を、その外側まで描き足す。
// ゲームの進み方・文言・絵は、CrazyGames（SDK なし）版と同じもの。
import { resolve } from 'node:path';
import { bundleForRecording } from '../../shared/tools/recording-build.mjs';

const gameDir = resolve(import.meta.dirname, '..');

/** pad = 左右、top・bottom = 上下に描き足す広さ。sign = 会場の看板を外へ寄せる量（論理座標）。 */
function patches({ pad, top, bottom, sign }) {
  const L = -pad;
  const R = 480 + pad;
  const W = 480 + pad * 2;
  const T = -top;
  const H = 640 + top + bottom;
  /** 帯の中身はそのままで、上はし・下はしに寄せる。 */
  const shifted = (name, args, call, dy) =>
    `export function ${name}(${args}): void {\n  ctx.save();\n  ctx.translate(0, ${dy});\n  ${name}Inner(${call});\n  ctx.restore();\n}\n\nfunction ${name}Inner(`;
  return {
    // 案内されたお客さんが、広がった画面のはしから出るまで歩かせる（480 のはばでは 1.6 秒で画面の外）
    'game.ts': [['l.t < 1.6 || !l.correct', `l.t < ${pad > 0 ? 2.5 : 1.6} || !l.correct`]],
    'render.ts': [
      ['  ctx.fillStyle = COLOR.bg;\n  ctx.fillRect(0, 0, WIDTH, HEIGHT);', `  ctx.fillStyle = COLOR.bg;\n  ctx.fillRect(${L}, ${T}, ${W}, ${H});`],
      ['ctx.fillRect(0, y, WIDTH, h);', `ctx.fillRect(${L}, y, ${W}, h);`]
    ],
    'scene.ts': [
      // 空と星（広げると斜めの筋に並んで見えるので、散らし方も変える）
      ['ctx.fillRect(0, HUD_H, WIDTH, GROUND_Y - HUD_H);', `ctx.fillRect(${L}, HUD_H - ${top}, ${W}, GROUND_Y - HUD_H + ${top});`],
      ['for (let k = 0; k < 14; k++) {\n    const x = (k * 97.3) % WIDTH;', `for (let k = 0; k < ${Math.round((14 * W * (110 + top)) / (480 * 110))}; k++) {\n    const x = ${L} + ((k * 0.7549) % 1) * ${W};`],
      ['const y = HUD_H + 6 + ((k * 37.1) % 50);', `const y = HUD_H - ${top} + 6 + ((k * 0.5698) % 1) * ${50 + top};`],
      // 遠くの森
      ['for (let k = 0; k < 13; k++) {\n    const x = k * 40 + (k % 2) * 12;', `for (let k = ${-Math.ceil(pad / 40)}; k < ${13 + Math.ceil(pad / 40)}; k++) {\n    const x = k * 40 + Math.abs(k % 2) * 12;`],
      ['44 + (k % 3) * 10', '44 + Math.abs(k % 3) * 10'],
      // 雪の地面と、手前へ続く道
      ['ctx.fillRect(0, GROUND_Y, WIDTH, FIELD_BOTTOM - GROUND_Y);', `ctx.fillRect(${L}, GROUND_Y, ${W}, FIELD_BOTTOM - GROUND_Y + ${bottom});`],
      ['const [l1, r1] = pathEdge(FIELD_BOTTOM);', `const [l1, r1] = pathEdge(FIELD_BOTTOM + ${bottom});`],
      ['ctx.lineTo(r1, FIELD_BOTTOM);', `ctx.lineTo(r1, FIELD_BOTTOM + ${bottom});`],
      ['ctx.lineTo(l1, FIELD_BOTTOM);', `ctx.lineTo(l1, FIELD_BOTTOM + ${bottom});`],
      // 左右の会場へ分かれる道
      ['330, side < 0 ? 0 : WIDTH, 340);', `330, side < 0 ? ${L} : ${R}, 340);`],
      ['ctx.lineTo(side < 0 ? 0 : WIDTH, 392);', `ctx.lineTo(side < 0 ? ${L} : ${R}, 392);`],
      // 旗の飾りを、同じ間かくで外へつなぐ
      ['  bunting(ctx, 0, 196, 150, 220, 8);', `  for (let x = 0; x > ${L}; x -= 168) {\n    bunting(ctx, x - 168, 196, x, 196, 8);\n    bunting(ctx, WIDTH - x + 168, 196, WIDTH - x, 196, 8);\n  }\n  bunting(ctx, 0, 196, 150, 220, 8);`],
      ['const x = side < 0 ? 58 : WIDTH - 58;', `const x = side < 0 ? ${58 - sign} : WIDTH - ${58 - sign};`],
      // 受付の床
      ['ctx.fillRect(0, LINE_Y + 8, WIDTH, FIELD_BOTTOM - LINE_Y - 8);', `ctx.fillRect(${L}, LINE_Y + 8, ${W}, FIELD_BOTTOM - LINE_Y - 8 + ${bottom});`],
      // 情報欄と案内欄：帯は画面いっぱい、中身は中央
      ['export function drawHud(', shifted('drawHud', 'ctx: CanvasRenderingContext2D, h: HudState', 'ctx, h', T)],
      ['ctx.fillRect(0, 0, WIDTH, HUD_H);', `ctx.fillRect(${L}, 0, ${W}, HUD_H);`],
      ['export function drawFooter(', shifted('drawFooter', 'ctx: CanvasRenderingContext2D', 'ctx', bottom)],
      ['ctx.fillRect(0, FIELD_BOTTOM, WIDTH, FOOTER_H);', `ctx.fillRect(${L}, FIELD_BOTTOM, ${W}, FOOTER_H);`]
    ],
    // エンディング：夜空・雪の広場・雪
    'demo.ts': [
      ['  ctx.fillRect(0, 0, WIDTH, HEIGHT);\n  // 花火', `  ctx.fillRect(${L}, ${T}, ${W}, ${H});\n  // 花火`],
      ['ctx.ellipse(WIDTH / 2, 520, 320, 150,', `ctx.ellipse(WIDTH / 2, 520, ${(320 * W) / 480}, 150,`],
      ['ctx.fillRect(0, 520, WIDTH, HEIGHT - 520);', `ctx.fillRect(${L}, 520, ${W}, HEIGHT - 520 + ${bottom});`]
    ],
    'ui.ts': [
      ['for (let k = 0; k < n; k++) {', `for (let k = 0; k < (n * ${W * H}) / ${480 * 640}; k++) {`],
      ['(k * 83.7 +', `(k * ${pad > 0 ? (W * 0.618034).toFixed(3) : 83.7} +`],
      ['% WIDTH) + WIDTH) % WIDTH);', `% ${W}) + ${W}) % ${W}) + ${L};`],
      ['% bottom) + bottom) % bottom);', `% (bottom + ${H - 640})) + (bottom + ${H - 640})) % (bottom + ${H - 640})) + ${T};`]
    ]
  };
}

export const bundle = (entry, screen, platform) => bundleForRecording({ gameDir, entry, patches: patches(screen), platform });

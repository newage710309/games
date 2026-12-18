// 申請用動画のための、録画専用ビルド。src/ のファイルは書きかえず、読みこむときにだけ画面の形を差しかえる。
// ゲームの進み方・当たり判定・文言・絵は、CrazyGames（SDK なし）版と同じもの。
import { readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const gameDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sharedDir = resolve(gameDir, '../shared');

/** 必ず 1 か所だけ置きかえる。ゲームのコードが変わって合わなくなったら、止める。 */
function swap(src, from, to, file) {
  if (src.split(from).length !== 2) throw new Error(`${file}: 録画用の差しかえ先が見つかりません: ${from}`);
  return src.replace(from, () => to);
}

/** 画面の形（width × height、論理座標）に合わせた差しかえ。情報欄などは、ゲームと同じ 480 のはばで中央に置く。 */
function patches({ width, height, ballY }) {
  const pad = (width - 480) / 2;
  return {
    'constants.ts': [
      ['export const WIDTH = 480;', `export const WIDTH = ${width};`],
      ['export const HEIGHT = 640;', `export const HEIGHT = ${height};`],
      ['export const BALL_SCREEN_Y = 200;', `export const BALL_SCREEN_Y = ${ballY};`]
    ],
    // カメラの倍率の計算は、ゲーム本来の画面はばのまま
    'game.ts': [["import { WIDTH } from './constants';", 'const WIDTH = 480;']],
    'scene.ts': [
      // 道ばたの木を、広がった画面のはしまで並べる
      ['for (let k = 0; k < 4; k++) {\n        const seed', `for (let k = 0; k < ${width > 480 ? 12 : 4}; k++) {\n        const seed`],
      ['0.34 + k * 0.1)', '0.34 + Math.min(k, 3) * 0.1)'],
      // 谷のがけの雪の段も、はしまで並べる（m = 0 はゲームと同じ）
      ['  for (let k = start; k <= end; k++) {\n    if (hash(k, dir + 9) < 0.35) continue;', `  for (let m = 0; m < ${width > 480 ? 5 : 1}; m++) for (let k = start; k <= end; k++) {\n    if (hash(k + m * 977, dir + 9) < 0.35 + Math.min(m, 1) * 0.2) continue;`],
      ['const y = k * STEP + hash(k, dir + 7) * 18;', 'const y = k * STEP + hash(k + m * 977, dir + 7) * 18;'],
      ['(14 + hash(k, dir + 8) * 70)', '(14 + m * 96 + hash(k + m * 977, dir + 8) * 70)'],
      // 画面がゆれても、はしに描いていないすき間が出ないように
      ['const x0 = v.camX - halfW - 4;', 'const x0 = v.camX - halfW - 40;'],
      ['const x1 = v.camX + halfW + 4;', 'const x1 = v.camX + halfW + 40;'],
      ['BALL_SCREEN_Y / v.zoom - 4;', 'BALL_SCREEN_Y / v.zoom - 40;'],
      ['(HEIGHT - BALL_SCREEN_Y) / v.zoom + 4;', '(HEIGHT - BALL_SCREEN_Y) / v.zoom + 40;'],
      // 情報欄：帯は画面いっぱい、中身は中央
      ['export function drawHud(', 'export function drawHud(ctx: CanvasRenderingContext2D, h: HudState): void {\n  ctx.save();\n  drawHudInner(ctx, h);\n  ctx.restore();\n}\n\nfunction drawHudInner('],
      ['ctx.fillRect(0, 0, WIDTH, HUD_H);', `ctx.fillRect(0, 0, WIDTH, HUD_H);\n  ctx.translate(${pad}, 0);`],
      ['ctx.fillRect(0, y, WIDTH, GAUGE_H);', `ctx.fillRect(${-pad}, y, WIDTH, GAUGE_H);`],
      ['const bw = WIDTH - bx - 24;', 'const bw = 480 - bx - 24;']
    ],
    // 面クリアの案内：下はしからの位置を、ゲームとそろえる
    'render.ts': [
      ["if (phase === 'stageClear') drawStageClear(ctx, game);", `if (phase === 'stageClear') {\n    ctx.save();\n    ctx.translate(0, ${height - 640});\n    drawStageClear(ctx, game);\n    ctx.restore();\n  }`]
    ]
  };
}

export async function bundle(entry, screen, platform = 'browser') {
  const table = patches(screen);
  const used = new Set();
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'esm',
    platform,
    target: 'es2022',
    alias: { '@platform': resolve(sharedDir, 'platform/crazygames-basic.ts'), '@shared': sharedDir },
    plugins: [
      {
        name: 'recording-screen',
        setup(b) {
          b.onLoad({ filter: /[\\/]src[\\/]game[\\/](constants|game|scene|render)\.ts$/ }, ({ path }) => {
            const file = basename(path);
            used.add(file);
            let contents = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
            for (const [from, to] of table[file]) contents = swap(contents, from, to, file);
            return { contents, loader: 'ts' };
          });
        }
      }
    ]
  });
  return result.outputFiles[0].text;
}

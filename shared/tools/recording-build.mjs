// 申請用動画のための、録画専用ビルド。作品の src/ は書きかえず、読みこむときにだけ差しかえる。
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';

const sharedDir = resolve(import.meta.dirname, '..');

/** 必ず 1 か所だけ置きかえる。ゲームのコードが変わって合わなくなったら、止める。 */
function swap(src, from, to, file) {
  if (src.split(from).length !== 2) throw new Error(`${file}: 録画用の差しかえ先が見つかりません: ${from}`);
  return src.replace(from, () => to);
}

/** patches は { 'scene.ts': [[元の文, 差しかえる文], …] }（src/game/ の中のファイル）。CrazyGames（SDK なし）版として作る。 */
export async function bundleForRecording({ gameDir, entry, patches, platform = 'browser' }) {
  const { build } = createRequire(join(gameDir, 'package.json'))('esbuild');
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'esm',
    platform,
    target: 'es2022',
    alias: { '@platform': join(sharedDir, 'platform/crazygames-basic.ts'), '@shared': sharedDir },
    plugins: [
      {
        name: 'recording-screen',
        setup(b) {
          b.onLoad({ filter: /[\\/]src[\\/]game[\\/]\w+\.ts$/ }, ({ path }) => {
            const file = basename(path);
            if (!Object.hasOwn(patches, file)) return undefined;
            let contents = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
            for (const [from, to] of patches[file]) contents = swap(contents, from, to, file);
            return { contents, loader: 'ts' };
          });
        }
      }
    ]
  });
  return result.outputFiles[0].text;
}

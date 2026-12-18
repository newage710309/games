// 各作品の vite.config.ts から使う共通設定。配信先は環境変数 GAME_TARGET（なければ website）。
import { resolve } from 'node:path';
import { loadDictionaries } from './dictionaries.mjs';
import { targetOf } from './targets.mjs';

export function gameConfig(gameDir, sharedDir = resolve(gameDir, '../shared')) {
  const name = process.env.GAME_TARGET || 'website';
  const target = targetOf(name);
  const website = name === 'website';
  return {
    root: gameDir,
    // './' -> GitHub Pages や配信先のサブパスでもそのまま動く
    base: './',
    publicDir: website ? 'public' : false,
    resolve: {
      alias: { '@platform': resolve(sharedDir, `platform/${name}.ts`), '@shared': sharedDir }
    },
    server: { fs: { allow: [gameDir, sharedDir] } },
    build: {
      target: 'es2020',
      outDir: website ? 'dist' : `dist-portal/${name}`,
      emptyOutDir: true,
      assetsDir: 'assets'
    },
    plugins: [htmlForTarget(gameDir, target, website)]
  };
}

/**
 * index.html を配信先に合わせる。
 * - %t:キー% を辞書の文に置きかえる
 * - <!-- @website --> 〜 <!-- /@website --> を自社サイト以外では消す
 * - SDK を、ゲームのスクリプトより先に読む
 */
function htmlForTarget(gameDir, target, website) {
  return {
    name: 'html-for-target',
    buildStart() {
      loadDictionaries(gameDir);
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const dict = loadDictionaries(gameDir)[target.lang];
        let out = html.replace(/%t:(\w+)%/g, (_, key) => {
          if (dict[key] === undefined) throw new Error(`index.html の %t:${key}% が辞書にありません`);
          return dict[key].replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
        });
        out = website
          ? out.replace(/[ \t]*<!-- \/?@website -->\r?\n/g, '')
          : out.replace(/[ \t]*<!-- @website -->[\s\S]*?<!-- \/@website -->\r?\n/g, '');
        out = out.replace('<html lang="ja">', `<html lang="${target.lang}"${website ? '' : ' class="portal"'}>`);
        if (target.sdk) out = out.replace(/(<meta charset="UTF-8" \/>\r?\n)/, `$1    <script src="${target.sdk}"></script>\n`);
        return out;
      }
    },
    generateBundle() {
      for (const [fileName, json] of Object.entries(target.extraFiles ?? {})) {
        this.emitFile({ type: 'asset', fileName, source: `${JSON.stringify(json, null, 2)}\n` });
      }
    }
  };
}

// 配信先ごとのビルド。例：node build.mjs 008yukidama crazygames-basic
// 配信先を省くと全部作る。website は <作品>/dist、ほかは release/<作品>-<配信先>.zip に出る。
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadDictionaries } from './shared/tools/dictionaries.mjs';
import { TARGETS, targetOf } from './shared/tools/targets.mjs';
import { readTree, verifyPortal } from './shared/tools/verify.mjs';
import { makeZip } from './shared/tools/zip.mjs';

const root = import.meta.dirname;
const [game, only] = process.argv.slice(2);

try {
  main();
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exitCode = 1;
}

function main() {
  if (!game || !/^\w+$/.test(game)) throw new Error('使い方：node build.mjs <作品フォルダ> [配信先]');
  const gameDir = join(root, game);
  if (!existsSync(join(gameDir, 'src/i18n'))) throw new Error(`${game} はまだ多言語化・配信先対応がすんでいません（shared/README.md の手順を見てください）`);
  const names = only ? [only] : Object.keys(TARGETS);
  names.forEach(targetOf);
  loadDictionaries(gameDir);
  run(gameDir, 'typescript/bin/tsc', ['--noEmit']);
  for (const name of names) build(gameDir, name);
}

function run(gameDir, script, args, env = {}) {
  const file = resolve(gameDir, 'node_modules', script);
  if (!existsSync(file)) throw new Error(`${game} で npm install をしてください`);
  const r = spawnSync(process.execPath, [file, ...args], { cwd: gameDir, stdio: 'inherit', env: { ...process.env, ...env } });
  if (r.status !== 0) throw new Error(`${script} が失敗しました`);
}

function build(gameDir, name) {
  const target = targetOf(name);
  run(gameDir, 'vite/bin/vite.js', ['build', '--logLevel', 'warn'], { GAME_TARGET: name });
  const outDir = join(gameDir, name === 'website' ? 'dist' : `dist-portal/${name}`);
  const files = readTree(outDir);
  const size = files.reduce((n, f) => n + f.data.length, 0);
  let line = `✓ ${name}: ${files.length} ファイル、展開後 ${(size / 1024).toFixed(1)} KB`;
  if (target.zip) {
    const errors = verifyPortal(files, target);
    if (errors.length > 0) throw new Error(`${name} の検査で問題が見つかりました：\n  ${errors.join('\n  ')}`);
    const zip = makeZip(files);
    mkdirSync(join(root, 'release'), { recursive: true });
    writeFileSync(join(root, 'release', `${game}-${name}.zip`), zip);
    line += ` → release/${game}-${name}.zip（${(zip.length / 1024).toFixed(1)} KB）`;
  } else line += ` → ${game}/dist/`;
  console.log(line);
}

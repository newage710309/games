// 作品のテスト。 例：node test.mjs 008yukidama
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const game = process.argv[2] ?? '';
const root = import.meta.dirname;
const testDir = join(root, game, 'test');
if (!/^\w+$/.test(game) || !existsSync(testDir)) {
  console.error('使い方：node test.mjs <作品フォルダ>（test/ のある作品だけ）');
  process.exit(1);
}
// esbuild は、作品フォルダの Vite についてくるものを使う
const { buildSync } = createRequire(join(root, game, 'package.json'))('esbuild');
const outdir = join(root, game, 'node_modules/.cache/test');
const files = readdirSync(testDir).filter((f) => f.endsWith('.test.ts'));
buildSync({
  entryPoints: files.map((f) => join(testDir, f)),
  outdir,
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  tsconfig: join(root, game, 'tsconfig.json'),
  logLevel: 'warning'
});
const r = spawnSync(process.execPath, ['--test', ...files.map((f) => join(outdir, f.replace(/\.ts$/, '.mjs')))], { stdio: 'inherit' });
process.exitCode = r.status ?? 1;

// CrazyGames 申請用の動画（横長 1920×1080・縦長 1080×1620、無音、60fps）を作る。
//   node tools/crazygames-video.mjs [landscape|portrait]
// 出力：../release/crazygames/yukidama-crazygames-<形>.mp4
// 冒頭 0.5 秒のカバー画像：../release/crazygames/Sakura-<形>.jpg を置いておくと入る（なければゲーム画面から始まる）。
// 出力先（カバー画像の置き場所も同じ）は、環境変数 OUT_DIR で変えられる。
// 必要なもの：ffmpeg・ffprobe、Chrome か Edge（CHROME=<パス> でも指定できる）、npm install ずみの node_modules。
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from './crazygames-video-build.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.OUT_DIR ?? join(here, '../../release/crazygames'));
const FPS = 60;
const COVER_FRAMES = 30;

/** 1 回の通しプレイ（種で決まる）から、はじめのコマ番号とコマ数で切り出す。早送りはしない。 */
const RUN = {
  seed: 5067,
  skill: 'じょうず',
  clips: [
    { from: 410, frames: 210 }, // 1 面：小さな雪玉で滑り、育ち始める
    { from: 4410, frames: 300 }, // 2 面：木や雪だるまを巻きこんで大きくなる
    { from: 5050, frames: 240 }, // 2 面：岩をよけながら進む
    { from: 5516, frames: 300 } // 2 面：とりでへ突入して、クリア
  ]
};

/** screen は論理座標。縦横比は出力と同じなので、ゆがまない。 */
const FORMATS = {
  landscape: { width: 1920, height: 1080, ratio: '16:9', screen: { width: 1024, height: 576, ballY: 180 } },
  portrait: { width: 1080, height: 1620, ratio: '2:3', screen: { width: 480, height: 720, ballY: 215 } }
};

const chrome = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
].find((p) => p && existsSync(p));
if (!chrome) throw new Error('Chrome が見つかりません。環境変数 CHROME で指定してください');

const body = async (req) => {
  const parts = [];
  for await (const c of req) parts.push(c);
  return Buffer.concat(parts);
};

function encoder(format, out) {
  const { width, height } = format;
  const cover = join(outDir, `Sakura-${format.name}.jpg`);
  const hasCover = existsSync(cover);
  const frames = ['-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-'];
  const toYuv = 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1';
  const args = hasCover
    ? [
        ...frames, '-loop', '1', '-framerate', String(FPS), '-i', cover, '-filter_complex',
        `[1:v]trim=end_frame=${COVER_FRAMES},scale=${width}:${height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${width}:${height},${toYuv}[c];[0:v]${toYuv}[g];[c][g]concat=n=2:v=1:a=0[v]`,
        '-map', '[v]'
      ]
    : [...frames, '-vf', toYuv];
  const ff = spawn('ffmpeg', [
    '-v', 'error', '-y', ...args, '-an', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '17',
    '-r', String(FPS), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-movflags', '+faststart', out
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  return { ff, hasCover };
}

async function record(name) {
  const format = { name, ...FORMATS[name] };
  const out = join(outDir, `yukidama-crazygames-${name}.mp4`);
  const js = await bundle(join(here, 'crazygames-video-page.ts'), format.screen);
  const { ff, hasCover } = encoder(format, out);
  const encoded = once(ff, 'close');
  const profile = mkdtempSync(join(tmpdir(), 'yukidama-video-'));

  let browser;
  const server = createServer();
  const result = await new Promise((ok, fail) => {
    server.on('request', async (req, res) => {
      try {
        if (req.url === '/') res.setHeader('content-type', 'text/html').end('<!doctype html><meta charset="utf-8"><script type="module" src="/page.js"></script>');
        else if (req.url === '/page.js') res.setHeader('content-type', 'text/javascript; charset=utf-8').end(js);
        else if (req.url === '/job') res.end(JSON.stringify({ ...RUN, width: format.width, height: format.height }));
        else if (req.url === '/frame') {
          if (!ff.stdin.write(await body(req))) await once(ff.stdin, 'drain');
          res.end();
        } else if (req.url === '/done') {
          const info = JSON.parse((await body(req)).toString());
          res.end();
          ok(info);
        } else if (req.url === '/error') {
          fail(new Error((await body(req)).toString()));
          res.end();
        } else res.writeHead(404).end();
      } catch (e) {
        fail(e);
      }
    });
    ff.on('error', fail);
    ff.on('exit', (code) => code && fail(new Error(`ffmpeg が終了しました（${code}）`)));
    server.listen(0, '127.0.0.1', () => {
      browser = spawn(chrome, [
        '--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', '--mute-audio',
        `http://127.0.0.1:${server.address().port}/`
      ], { stdio: 'ignore' });
      browser.on('error', fail);
      browser.on('exit', () => fail(new Error('録画の途中で Chrome が終了しました')));
    });
  }).finally(() => {
    browser?.kill();
    server.closeAllConnections();
    server.close();
    ff.stdin.end();
  });
  const [code] = await encoded;
  if (code !== 0) throw new Error(`ffmpeg が失敗しました（${code}）`);
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch {
    // Chrome がまだつかんでいるとき。一時フォルダなので、残っても困らない
  }
  return { format, out, hasCover, ...result };
}

/** 書き出した動画を ffprobe で調べ、仕様に合わなければ止める。 */
function verify({ format, out, hasCover, texts, clips }) {
  const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', out], { encoding: 'utf8' }));
  const v = info.streams.find((s) => s.codec_type === 'video');
  const seconds = Number(info.format.duration);
  const mb = Number(info.format.size) / 1024 / 1024;
  const japanese = texts.filter((s) => /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/.test(s));
  // 黒帯：画面のはしに、黒いままの行・列がないか
  const crop = spawnText('ffmpeg', ['-hide_banner', '-i', out, '-vf', 'cropdetect=limit=16:round=2:reset=0', '-f', 'null', '-']);
  const area = crop.match(/crop=(\d+:\d+:\d+:\d+)/g)?.at(-1);
  const black = /black_start/.test(spawnText('ffmpeg', ['-hide_banner', '-i', out, '-vf', 'blackdetect=d=0.01:pix_th=0.1', '-f', 'null', '-']));
  const checks = {
    [`解像度 ${v.width}×${v.height}`]: v.width === format.width && v.height === format.height,
    [`縦横比 ${v.display_aspect_ratio}（画素 ${v.sample_aspect_ratio}）`]: v.display_aspect_ratio === format.ratio && v.sample_aspect_ratio === '1:1',
    [`再生時間 ${seconds.toFixed(2)} 秒`]: seconds >= 15 && seconds <= 20,
    [`フレームレート ${v.avg_frame_rate}、${v.nb_read_frames} コマ`]: v.avg_frame_rate === `${FPS}/1` && v.r_frame_rate === `${FPS}/1`,
    [`容量 ${mb.toFixed(1)} MB`]: mb <= 50,
    [`${v.codec_name} / ${v.pix_fmt}`]: v.codec_name === 'h264' && v.pix_fmt === 'yuv420p',
    [`音声トラック ${info.streams.filter((s) => s.codec_type === 'audio').length} 本`]: info.streams.length === 1,
    [`描いた文字 ${texts.length} 種に日本語 ${japanese.length} 種`]: japanese.length === 0,
    [`黒帯なし（${area}）`]: area === `crop=${format.width}:${format.height}:0:0`,
    '黒い画面なし': !black
  };
  console.log(`\n${out}`);
  for (const [label, ok] of Object.entries(checks)) console.log(`  ${ok ? 'OK' : 'NG'}  ${label}`);
  console.log(`  ${hasCover ? 'OK  冒頭にカバー画像あり' : `注意  カバー画像なし（Sakura-${format.name}.jpg を ${outDir} に置いて作り直す）`}`);
  console.log(`  場面 ${JSON.stringify(clips)}`);
  console.log(`  文字 ${texts.filter((s) => /[^\d,+]/.test(s) && !/^\d+(m|cm)$/.test(s)).join(' | ')}`);
  return Object.values(checks).every(Boolean);
}

/** ffmpeg の検出結果は標準エラーに出る。 */
function spawnText(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stderr;
}

const names = process.argv[2] ? [process.argv[2]] : Object.keys(FORMATS);
if (names.some((n) => !FORMATS[n])) throw new Error(`形は ${Object.keys(FORMATS).join(' / ')} のどちらかです`);
mkdirSync(outDir, { recursive: true });
let ok = true;
for (const name of names) ok = verify(await record(name)) && ok;
process.exitCode = ok ? 0 : 1;

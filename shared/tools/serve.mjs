// 配布用 ZIP の中身を、配信先に近い形（サブパス + 別オリジンの iframe）で開く。
//   node shared/tools/serve.mjs 008yukidama [ポート]
//   http://localhost:5200/                        … 一覧
//   http://localhost:5200/frame/<配信先>          … iframe の中（ゲーム側は次のポート番号）
// YouTube 版には、外部通信を止める Content-Security-Policy をつける。
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { TARGETS } from './targets.mjs';

const game = process.argv[2] ?? '008yukidama';
const port = Number(process.argv[3] ?? process.env.PORT ?? 5200);
const root = resolve(import.meta.dirname, '../..', game);
const portals = Object.keys(TARGETS).filter((n) => n !== 'website');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const YOUTUBE_CSP =
  "default-src 'none'; script-src 'self' https://www.youtube.com/game_api/; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; media-src 'self' blob:; connect-src 'self' blob: data:";

const html = (res, body) => res.writeHead(200, { 'content-type': MIME['.html'] }).end(`<!doctype html><meta charset="utf-8">${body}`);

function handle(req, res) {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/') {
    return html(res, `<h1>${game}</h1><ul>${portals.map((p) => `<li>${p}: <a href="/play/sub/${p}/index.html">直接</a> / <a href="/frame/${p}">iframe</a>`).join('')}</ul>`);
  }
  const frame = /^\/frame\/([\w-]+)$/.exec(path);
  if (frame && portals.includes(frame[1])) {
    return html(
      res,
      `<style>body{margin:0;height:200vh;background:#ddd}iframe{border:0;width:100vw;height:80vh}</style><iframe src="http://localhost:${port + 1}/play/sub/${frame[1]}/index.html" sandbox="allow-scripts allow-same-origin" allow="autoplay"></iframe>`
    );
  }
  const play = /^\/play\/sub\/([\w-]+)\/(.+)$/.exec(path);
  if (play && portals.includes(play[1])) {
    const dir = join(root, 'dist-portal', play[1]);
    const file = resolve(dir, play[2]);
    if (file.startsWith(dir + sep) && existsSync(file)) {
      const headers = { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' };
      if (play[1] === 'youtube') headers['content-security-policy'] = YOUTUBE_CSP;
      return res.writeHead(200, headers).end(readFileSync(file));
    }
  }
  console.error(`404 ${path}`);
  res.writeHead(404).end('not found');
}

for (const p of [port, port + 1]) createServer(handle).listen(p, '127.0.0.1');
console.log(`http://localhost:${port}/`);

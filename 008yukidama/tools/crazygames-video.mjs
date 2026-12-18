// CrazyGames 申請用の動画（横長 1920×1080・縦長 1080×1620、無音、60fps）を作る。
//   node tools/crazygames-video.mjs [landscape|portrait]
// 出力：../release/crazygames/yukidama-crazygames-<形>.mp4
// 冒頭 0.5 秒のカバー画像：../release/crazygames/Sakura-<形>.jpg を置いておくと入る（なければゲーム画面から始まる）。
// 出力先（カバー画像の置き場所も同じ）は、環境変数 OUT_DIR で変えられる。書き出しと検査は shared/tools/crazygames-video.mjs。
import { join } from 'node:path';
import { makeVideos } from '../../shared/tools/crazygames-video.mjs';
import { bundle } from './crazygames-video-build.mjs';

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

await makeVideos({
  name: 'yukidama',
  coverName: 'Sakura',
  formats: FORMATS,
  job: RUN,
  bundlePage: (screen) => bundle(join(import.meta.dirname, 'crazygames-video-page.ts'), screen),
  only: process.argv[2]
});

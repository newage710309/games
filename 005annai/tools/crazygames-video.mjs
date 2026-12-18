// CrazyGames 申請用の動画（横長 1920×1080・縦長 1080×1620、無音、60fps）を作る。
//   node tools/crazygames-video.mjs [landscape|portrait]
// 出力：../release/crazygames/annai-crazygames-<形>.mp4
// 冒頭 0.5 秒のカバー画像：../release/crazygames/Annai-<形>.jpg を置いておくと入る（なければゲーム画面から始まる）。
// 出力先（カバー画像の置き場所も同じ）は、環境変数 OUT_DIR で変えられる。書き出しと検査は shared/tools/crazygames-video.mjs。
import { join } from 'node:path';
import { makeVideos } from '../../shared/tools/crazygames-video.mjs';
import { bundle } from './crazygames-video-build.mjs';

/** 1 回の通しプレイ（種で決まる）から、はじめのコマ番号とコマ数で切り出す。早送りはしない。 */
const RUN = {
  seed: 423,
  clips: [
    { from: 1878, frames: 190 }, // 1 面：左右にテンポよく案内する
    { from: 4824, frames: 240 }, // 2 面：変装した雪だるまを見やぶって断る
    { from: 8296, frames: 440 }, // 3 面：列が受付にせまり、急いでさばいてクリア
    { from: 8875, frames: 210 } // エンディング
  ]
};

/** screen は、ゲーム画面（480×640）の外側に描き足す広さ。足したあとの縦横比は出力と同じなので、ゆがまない。 */
const FORMATS = {
  landscape: { width: 1920, height: 1080, ratio: '16:9', screen: { pad: 336, top: 0, bottom: 8, sign: 150 } },
  portrait: { width: 1080, height: 1620, ratio: '2:3', screen: { pad: 0, top: 40, bottom: 40, sign: 0 } }
};

await makeVideos({
  name: 'annai',
  coverName: 'Annai',
  formats: FORMATS,
  job: RUN,
  bundlePage: (screen) => bundle(join(import.meta.dirname, 'crazygames-video-page.ts'), screen),
  only: process.argv[2]
});

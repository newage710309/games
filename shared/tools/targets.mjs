// 配信先ごとのビルドの違いは、ここだけで決める。
const MB = 1024 * 1024;

/**
 * sdk     : <head> の最初に、ゲームより先に読む SDK
 * hosts   : 出力に残っていてよい外部ホスト
 * forbid  : 出力に入っていてはいけない文字列（配信先の決まり）
 * limits  : 展開後の上限（files = 個数、total = 合計、file = 1 ファイル）
 */
export const TARGETS = {
  website: { lang: 'ja', zip: false },
  'crazygames-basic': {
    lang: 'en',
    zip: true,
    hosts: [],
    forbid: ['CrazyGames.SDK'],
    limits: { files: 1500, total: 20 * MB, file: 20 * MB }
  },
  'crazygames-sdk': {
    lang: 'en',
    zip: true,
    sdk: 'https://sdk.crazygames.com/crazygames-sdk-v3.js',
    hosts: ['sdk.crazygames.com'],
    forbid: ['requestAd', 'requestBanner'],
    limits: { files: 1500, total: 20 * MB, file: 20 * MB }
  },
  youtube: {
    lang: 'en',
    zip: true,
    sdk: 'https://www.youtube.com/game_api/v1',
    hosts: ['www.youtube.com'],
    forbid: ['localStorage', 'sessionStorage', 'indexedDB', 'visibilitychange', 'navigator.language'],
    limits: { files: 8000, total: 15 * MB, file: 512 * 1024 }
  },
  playgama: {
    lang: 'en',
    zip: true,
    sdk: 'https://bridge.playgama.com/v2/stable/playgama-bridge.js',
    hosts: ['bridge.playgama.com'],
    forbid: ['localStorage', 'sessionStorage', 'indexedDB', 'navigator.language'],
    limits: { files: 8000, total: 300 * MB, file: 300 * MB },
    extraFiles: {
      'playgama-bridge-config.json': {
        advertisement: {
          minimumDelayBetweenInterstitial: 60,
          interstitial: { placements: [{ id: 'level_completed' }, { id: 'game_over' }] }
        }
      }
    }
  }
};

export function targetOf(name) {
  if (!Object.hasOwn(TARGETS, name)) throw new Error(`配信先 "${name}" はありません（${Object.keys(TARGETS).join(' / ')}）`);
  return TARGETS[name];
}

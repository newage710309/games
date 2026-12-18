// 配信先への知らせ・保存・辞書のテスト。 実行：node test.mjs 008yukidama
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HighScoreStore } from '@shared/highscore';
import { Suspender } from '@shared/suspender';
import type { Platform } from '@shared/platform/types';
import { createPlatform as createBasic } from '../../shared/platform/crazygames-basic';
import { createPlatform as createCrazy } from '../../shared/platform/crazygames-sdk';
import { createPlatform as createPlaygama } from '../../shared/platform/playgama';
import { createPlatform as createYouTube } from '../../shared/platform/youtube';
// @ts-expect-error 型のない道具
import { compareDictionaries } from '../../shared/tools/dictionaries.mjs';
import { i18n } from '../src/i18n';
import { platform as website } from '../src/platform';
import { Game, PAUSE_MENU, seededRandom } from '../src/game/game';
import { Lifecycle } from '../src/game/lifecycle';
import { SKILLS, playOnce } from '../src/game/bot';

const options = { gameId: 'g', websiteSaveKey: 'g.highscore.v1' };
const silent = { play() {}, muted: false, toggleMute: () => false };
const host = { suspend() {}, resume() {}, setPlatformMuted() {} };

/** 呼ばれた順に記録するだけの配信先。 */
function recorder() {
  const log: string[] = [];
  const platform = {
    gameplayStart: () => log.push('start'),
    gameplayStop: () => log.push('stop'),
    level: (e: string, n: number) => log.push(`${e}${n}`),
    adBreak: (p: string) => log.push(`ad:${p}`)
  };
  const game = new Game(silent, seededRandom(3));
  const life = new Lifecycle(platform);
  const run = (seconds: number): void => {
    for (let i = 0; i < seconds * 30; i++) {
      game.update(1 / 30);
      life.sync(game);
    }
  };
  const count = (name: string): number => log.filter((l) => l === name).length;
  return { log, game, life, run, count };
}

function fakeBrowser(globals: Record<string, unknown> = {}) {
  const store = new Map<string, string>();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  Object.assign(globalThis, {
    window: globals,
    document: doc,
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) }
  });
  return { store, doc };
}

test('プレイ → 停止 → 再開 → 終了で、開始と停止が 2 回ずつ。再挑戦で開始が 1 回ふえる', () => {
  const { game, life, run, count } = recorder();
  run(2);
  assert.equal(count('start'), 0, 'タイトルでは送らない');
  game.start();
  run(2);
  assert.equal(count('start'), 0, '「よーい」では送らない');
  run(1);
  assert.equal(count('start'), 1);
  game.togglePause();
  life.sync(game);
  life.sync(game);
  assert.equal(count('stop'), 1);
  game.togglePause();
  life.sync(game);
  assert.equal(count('start'), 2);
  game.cm = 1; // 小さくなりすぎてゲームオーバー
  run(5);
  assert.equal(game.phase, 'gameover');
  assert.deepEqual([count('start'), count('stop')], [2, 2]);
  game.confirm();
  run(1);
  game.start();
  run(3);
  assert.equal(count('start'), 3);
  assert.equal(count('ad:game_over'), 1);
});

test('ポーズからタイトルへ戻っても、停止は 1 回だけ', () => {
  const { game, run, count } = recorder();
  game.start();
  run(3);
  game.togglePause();
  run(0.1);
  game.tap(PAUSE_MENU.title.x + 5, PAUSE_MENU.title.y + 5);
  run(1);
  assert.equal(game.phase, 'title');
  assert.deepEqual([count('start'), count('stop')], [1, 1]);
  assert.equal(count('ad:game_over'), 0);
});

test('割りこみ（タブ非表示など）はポーズにするだけで、手動ポーズも消音も解除しない', () => {
  const { game, run } = recorder();
  game.start();
  run(3);
  game.interrupt();
  assert.equal(game.phase, 'paused');
  game.interrupt();
  assert.equal(game.phase, 'paused');
});

test('止める理由が重なっても、全部なくなるまで再開しない', () => {
  const log: string[] = [];
  const s = new Suspender({ onSuspend: () => log.push('止'), onResume: () => log.push('再'), onMute() {} });
  s.suspend('ad');
  s.suspend('sdk');
  s.suspend('ad');
  s.resume('ad');
  assert.deepEqual(log, ['止']);
  s.resume('sdk');
  s.resume('sdk');
  assert.deepEqual(log, ['止', '再']);
});

test('3 面を自動プレイで最後まで遊べる（同じ乱数なら同じ結果）', () => {
  const play = (seed: number) => playOnce(new Game(silent, seededRandom(seed)), SKILLS['ふつう']!, seededRandom(seed + 100));
  assert.deepEqual(play(1), play(1));
  const games = Array.from({ length: 12 }, (_, i) => {
    const game = new Game(silent, seededRandom(i));
    playOnce(game, SKILLS['じょうず']!, seededRandom(i + 100));
    return game;
  });
  assert.ok(games.some((g) => g.starLog.length === 3), '3 面クリアが 1 回はある');
});

test('セーブ：読めないあいだは上書きせず、小さい点では保存しない', async () => {
  const saved: string[] = [];
  let fail = true;
  const platform = {
    loadData: async () => {
      if (fail) throw new Error('offline');
      return '500';
    },
    saveData: async (d: string) => void saved.push(d),
    sendScore: (n: number) => void saved.push(`score${n}`)
  } as unknown as Platform;
  const loaded: number[] = [];
  const store = new HighScoreStore(platform, (n) => loaded.push(n));
  await store.load();
  await store.save(900);
  assert.deepEqual(saved, [], '読めていないので保存しない');
  fail = false;
  await store.save(400);
  assert.deepEqual([saved, loaded], [[], [500]]);
  await store.save(900);
  assert.deepEqual(saved, ['900', 'score900']);
});

test('自社サイトは今までの保存キーを使い、CrazyGames とは分ける', async () => {
  const { store } = fakeBrowser();
  store.set('sakura-yukidama.highscore.v1', '1234');
  assert.equal(await website.loadData(), '1234');
  const basic = createBasic(options);
  await basic.saveData('9');
  basic.saveLanguage('ja');
  assert.equal(store.get('sakura-yukidama.highscore.v1'), '1234');
  assert.deepEqual([website.defaultLang, basic.defaultLang], ['ja', 'en']);
  assert.equal(await basic.language(), 'ja');
  assert.equal(await website.language(), null);
});

test('CrazyGames SDK：初期化のあとで通知し、SDK がなくても動く', async () => {
  const log: string[] = [];
  let listener: (s: object) => void = () => {};
  const SDK = {
    environment: 'uninitialized',
    init: async () => {
      log.push('init');
      SDK.environment = 'local';
    },
    game: {
      settings: { muteAudio: true },
      gameplayStart: () => log.push('start'),
      gameplayStop: () => log.push('stop'),
      addSettingsChangeListener: (l: typeof listener) => (listener = l)
    }
  };
  fakeBrowser({ CrazyGames: { SDK } });
  const muted: boolean[] = [];
  const p = createCrazy(options);
  await p.init({ ...host, setPlatformMuted: (m) => muted.push(m) });
  p.gameplayStart();
  p.gameplayStop();
  listener({ muteAudio: false });
  assert.deepEqual(log, ['init', 'start', 'stop']);
  assert.deepEqual(muted, [true, false]);

  fakeBrowser();
  const none = createCrazy(options);
  await none.init(host);
  none.gameplayStart();
});

test('YouTube：決まった順に呼び、一時停止と消音を伝える', async () => {
  const log: string[] = [];
  const on: Record<string, (v?: boolean) => void> = {};
  const ytgame = {
    IN_PLAYABLES_ENV: true,
    game: {
      firstFrameReady: () => log.push('first'),
      gameReady: () => log.push('ready'),
      loadData: async () => '',
      saveData: async (d: string) => void log.push(`save${d}`)
    },
    system: {
      getLanguage: async () => 'ja-JP',
      isAudioEnabled: () => false,
      onAudioEnabledChange: (f: (v?: boolean) => void) => (on['audio'] = f),
      onPause: (f: () => void) => (on['pause'] = f),
      onResume: (f: () => void) => (on['resume'] = f)
    },
    engagement: { sendScore: async ({ value }: { value: number }) => void log.push(`score${value}`) }
  };
  fakeBrowser({ ytgame });
  const p = createYouTube(options);
  await p.init({ suspend: (r) => log.push(`止${r}`), resume: (r) => log.push(`再${r}`), setPlatformMuted: (m) => log.push(`mute${m}`) });
  p.firstFrameReady();
  i18n.setLang(await p.language(), p.defaultLang);
  assert.equal(i18n.lang, 'ja');
  p.gameReady();
  const store = new HighScoreStore(p, () => {});
  await store.load();
  await store.save(7);
  on['pause']!();
  on['resume']!();
  on['audio']!(true);
  assert.deepEqual(log, ['mutetrue', 'first', 'ready', 'save7', 'score7', '止sdk', '再sdk', 'mutefalse']);
  i18n.setLang('fr-FR', 'en');
  assert.equal(i18n.lang, 'en', 'ない言語は既定の言語に戻す');
});

test('Playgama：初期化のあとだけ API を使い、広告のあいだは止める', async () => {
  const log: string[] = [];
  const on: Record<string, (v: never) => void> = {};
  const listen = (e: string, f: (v: never) => void) => (on[e] = f);
  const bridge = {
    initialize: async () => void log.push('init'),
    EVENT_NAME: { AUDIO_STATE_CHANGED: 'audio', PAUSE_STATE_CHANGED: 'pause', INTERSTITIAL_STATE_CHANGED: 'ad' },
    platform: { language: 'en', isAudioEnabled: true, on: listen, sendMessage: (m: string) => void log.push(m) },
    storage: { get: async () => [null], set: async (k: string[], v: string[]) => void log.push(`${k}=${v}`) },
    advertisement: { on: listen, showInterstitial: (p: string) => void log.push(`ad:${p}`) }
  };
  fakeBrowser({ bridge });
  const p = createPlaygama(options);
  p.gameReady();
  assert.deepEqual(log, []);
  await p.init({ ...host, suspend: (r) => log.push(`止${r}`), resume: (r) => log.push(`再${r}`) });
  p.gameReady();
  p.level('completed', 1);
  p.adBreak('level_completed');
  (on['ad'] as (s: string) => void)('opened');
  (on['ad'] as (s: string) => void)('failed');
  await p.saveData('5');
  assert.equal(await p.loadData(), null);
  assert.deepEqual(log, ['init', 'game_ready', 'level_completed', 'ad:level_completed', '止ad', '再ad', 'save_v1=5']);
});

test('辞書のキーと変数の食いちがいを見つける', () => {
  assert.deepEqual(compareDictionaries({ ja: { a: '{n}', b: '' }, en: { a: '{n}', b: '' } }), []);
  assert.equal(compareDictionaries({ ja: { a: '{n}', b: '' }, en: { a: '{m}', c: '' } }).length, 3);
});

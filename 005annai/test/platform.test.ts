// 配信先への知らせ・保存・文言・遊び方のテスト。 実行：node test.mjs 005annai
// SDK のアダプターと停止の管理そのものは、008yukidama/test で確かめている。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HighScoreStore } from '@shared/highscore';
import { createPlatform as createBasic } from '../../shared/platform/crazygames-basic';
import { i18n, t } from '../src/i18n';
import { platform as website } from '../src/platform';
import { LANG_BUTTONS, PAUSE_MENU, Game, correctDir, missMessage, seededRandom, type Guest } from '../src/game/game';
import { BEASTS, BIRDS } from '../src/game/guests';
import type { Dir } from '../src/game/input';
import { Lifecycle } from '../src/game/lifecycle';

const silent = { play() {}, muted: false, toggleMute: () => false };
const DT = 1 / 60;

/** 呼ばれた順に記録するだけの配信先と、自動で案内する係。 */
function recorder(seed = 3) {
  const log: string[] = [];
  const game = new Game(silent, seededRandom(seed));
  const life = new Lifecycle({
    gameplayStart: () => log.push('start'),
    gameplayStop: () => log.push('stop'),
    level: (e: string, n: number) => log.push(`${e}${n}`),
    adBreak: (p: string) => log.push(`ad:${p}`)
  });
  let wait = 0;
  /** guide = true なら、0.6 秒に 1 人ずつ正しく案内する。 */
  const run = (seconds: number, guide = false, until: () => boolean = () => false): void => {
    for (let i = 0; i < seconds / DT && !until(); i++) {
      wait -= DT;
      if (guide && game.phase === 'playing' && wait <= 0) {
        game.swipe(correctDir(game.queue[0]!.guest));
        wait = 0.6;
      }
      game.update(DT);
      life.sync(game);
    }
  };
  const swipeWrong = (): void => {
    const ok = correctDir(game.queue[0]!.guest);
    game.swipe((['left', 'right', 'up'] as Dir[]).find((d) => d !== ok)!);
    life.sync(game);
  };
  const count = (name: string): number => log.filter((l) => l === name).length;
  return { log, game, life, run, swipeWrong, count };
}

test('プレイ → 停止 → 再開 → まちがえて終了で、開始と停止が 2 回ずつ。「よーい」では送らない', () => {
  const { game, life, run, swipeWrong, count, log } = recorder();
  run(1);
  game.start();
  run(2);
  assert.equal(game.phase, 'ready');
  assert.equal(count('start'), 0);
  game.swipe('left');
  assert.equal(game.phase, 'ready', '「よーい」のあいだは案内できない');
  run(0.5);
  assert.equal(game.phase, 'playing');
  assert.equal(count('start'), 1);
  game.togglePause();
  life.sync(game);
  life.sync(game);
  game.togglePause();
  life.sync(game);
  swipeWrong();
  assert.equal(game.phase, 'miss');
  run(5);
  assert.equal(game.phase, 'gameover');
  assert.deepEqual(log, ['started1', 'start', 'stop', 'paused1', 'start', 'resumed1', 'stop', 'failed1']);
});

test('すぐに何度もまちがえて再挑戦しても、毎回 開始 1 回・停止 1 回', () => {
  const { game, run, swipeWrong, log } = recorder();
  const once = ['started1', 'start', 'stop', 'failed1', 'ad:game_over'];
  for (let n = 1; n <= 4; n++) {
    run(0.4);
    game.tap(null, null); // タイトルから
    run(5, false, () => game.phase === 'playing');
    swipeWrong(); // 操作できるようになった直後にゲームオーバー
    run(5, false, () => game.phase === 'gameover' && game.phaseTime > 1.3);
    game.tap(null, null); // ゲームオーバーからタイトルへ
    run(0.1);
    assert.equal(game.phase, 'title');
    assert.deepEqual(log, Array.from({ length: n }, () => once).flat());
  }
});

test('待たせすぎたゲームオーバーでも、停止は 1 回', () => {
  const { game, run, log } = recorder();
  game.start();
  run(10);
  assert.equal(game.phase, 'gameover');
  assert.equal(game.missReason, 'timeout');
  assert.deepEqual(log, ['started1', 'start', 'stop', 'failed1']);
});

test('ポーズからタイトルへ戻っても、停止は 1 回だけで、ゲームオーバーの広告は出さない', () => {
  const { game, run, count } = recorder();
  game.start();
  run(3);
  game.togglePause();
  run(0.1);
  game.tap(PAUSE_MENU.title.x + 5, PAUSE_MENU.title.y + 5);
  run(1);
  assert.equal(game.phase, 'title');
  assert.deepEqual([count('start'), count('stop'), count('ad:game_over')], [1, 1, 0]);
});

test('割りこみ（タブ非表示など）はポーズにするだけで、復帰しても勝手に再開しない', () => {
  for (const seconds of [1, 3]) {
    const { game, life, run, count } = recorder();
    game.start();
    run(seconds);
    const from = game.phase;
    game.interrupt();
    life.sync(game);
    game.interrupt();
    assert.equal(game.phase, 'paused');
    run(30);
    assert.equal(game.phase, 'paused');
    assert.equal(count('start'), count('stop'));
    game.togglePause();
    assert.equal(game.phase, from);
  }
});

test('3 面を最後まで遊べて、知らせが面ごとにそろう', () => {
  const { game, run, log } = recorder();
  game.start();
  run(400, true, () => game.phase === 'result');
  assert.equal(game.phase, 'result');
  const stage = (n: number): string[] => [`started${n}`, 'start', 'stop', `completed${n}`];
  assert.deepEqual(log, [...stage(1), 'ad:level_completed', ...stage(2), 'ad:level_completed', ...stage(3)]);
  assert.ok(game.guided >= 50 && game.score > game.guided * 10);
});

test('自社サイトは今までの保存キーを使い、CrazyGames とは分ける', async () => {
  const store = new Map([['sakura-annai.highscore.v1', '1234']]);
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } });
  const game = new Game(silent);
  const scores = new HighScoreStore(website, (n) => game.restoreHiScore(n));
  game.onHiScore = (n) => void scores.save(n);
  await scores.load();
  assert.equal(game.hiScore, 1234);
  const basic = createBasic({ gameId: 'sakura-annai', websiteSaveKey: 'sakura-annai.highscore.v1' });
  await basic.saveData('9');
  assert.equal(store.get('sakura-annai.highscore.v1'), '1234');
  await scores.save(1500);
  assert.equal(store.get('sakura-annai.highscore.v1'), '1500');
  assert.deepEqual([website.defaultLang, basic.defaultLang], ['ja', 'en']);
});

test('言語のボタンは言語だけを変え、ゲームは始めない', () => {
  const { game, run } = recorder();
  const picked: string[] = [];
  game.onLanguage = (l) => picked.push(l);
  run(1);
  for (const b of LANG_BUTTONS) game.tap(b.x + 5, b.y + 5);
  assert.deepEqual([picked, game.phase], [['en'], 'title']);
  game.tap(240, 300);
  assert.equal(game.phase, 'ready');
});

test('まちがえたときの文が、全部のお客さん・両方の言語でできている', () => {
  const guests: Guest[] = [
    ...[...BIRDS, ...BEASTS].map((kind) => ({ type: 'animal', kind }) as const),
    ...(['none', 'karasu', 'risu', 'kitsune', 'usagi', 'sumi', 'doro', 'kigurumi', 'shimaenaga'] as const).map((disguise) => ({ type: 'snow', disguise }) as const)
  ];
  const all = (lang: string): string[] => {
    i18n.setLang(lang, 'ja');
    return guests.flatMap((g) => [...missMessage(g, 'wrong'), ...missMessage(g, 'timeout')]);
  };
  const en = all('en');
  for (const s of en) assert.match(s, /^[\x20-\x7e’…]+$/, s);
  assert.ok(en.includes('The crow goes to the Sky Zone.'));
  const ja = all('ja');
  for (const s of ['カラスさんは そらの かいじょう だよ', 'エゾモモンガさんは とぶけど けもの だよ', '「キツネのお面」に だまされちゃった…', 'ゆきだるまを またせすぎちゃった']) {
    assert.ok(ja.includes(s), s);
  }
  for (const s of [...en, ...ja]) assert.doesNotMatch(s, /[{}]/);
  assert.equal(t('docTitle'), 'さくらちゃんの案内係');
});

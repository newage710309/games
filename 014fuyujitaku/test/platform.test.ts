// ルール・操作・配信先への知らせ・保存のテスト。 実行：node test.mjs 014fuyujitaku
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HighScoreStore } from '@shared/highscore';
import type { Platform } from '@shared/platform/types';
import { createPlatform as createBasic } from '../../shared/platform/crazygames-basic';
// @ts-expect-error 型のない道具
import { compareDictionaries } from '../../shared/tools/dictionaries.mjs';
import en from '../src/i18n/en.json';
import ja from '../src/i18n/ja.json';
import { platform as website } from '../src/platform';
import { playOnce } from '../src/game/bot';
import { BOX } from '../src/game/constants';
import { Game, PAUSE_MENU, RESULT_BUTTONS, type GameOptions } from '../src/game/game';
import { Lifecycle } from '../src/game/lifecycle';
import { World, type Nut } from '../src/game/physics';
import { DROP_COOLDOWN, ENDING_TIME, NUTS, OVERFLOW_TIME, STEP } from '../src/game/tuning';

const silent = { muted: false, toggleMute: () => false, play() {}, merge() {}, knock() {} };

function started(options: GameOptions = { seed: 3 }): Game {
  const game = new Game(silent, options);
  game.start();
  return game;
}
const run = (game: Game, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) game.update(STEP);
};
/** すばこに実を置く（もうくっつける状態で）。 */
function put(game: Game, level: number, x: number, y = BOX.bottom - NUTS[level]!.r): Nut {
  const n = game.world.add(level, x, y);
  n.touched = true;
  n.age = 0.5;
  return n;
}
/** 実が増えすぎないように片づけながら、count 個になるまで落とす。 */
function dropUntil(game: Game, count: number): void {
  while (game.drops < count) {
    if (game.canDrop) {
      game.world.nuts = [];
      game.drop();
    }
    game.step();
  }
}

test('最初の 3 個は 1・1・2。そのあとは 10 個ごとに同じ中身のふくろ', () => {
  const levels = (seed: number): number[] => {
    const game = started({ seed, events: false });
    const out: number[] = [];
    while (out.length < 33) {
      if (game.canDrop) {
        out.push(game.holding);
        game.world.nuts = [];
        game.drop();
      }
      game.step();
    }
    return out;
  };
  const a = levels(1);
  assert.deepEqual(a.slice(0, 3), [1, 1, 2]);
  for (const k of [3, 13, 23]) assert.deepEqual(a.slice(k, k + 10).sort(), [1, 1, 1, 1, 2, 2, 2, 3, 3, 4]);
  assert.deepEqual(levels(1), a, '同じ種なら同じ順番');
  assert.notDeepEqual(levels(2), a);
});

test('連鎖の点：どんぐり → コクワ → くるみ で 10 + 20×2 + 40×3 = 170 点', () => {
  const game = started();
  put(game, 1, 200);
  put(game, 1, 230);
  put(game, 2, 215, 544);
  put(game, 3, 215, 494);
  run(game, 1.5);
  assert.equal(game.score, 170);
  assert.equal(game.best, 4);
});

test('1.0 秒をこえると連鎖は数え直す', () => {
  const game = started();
  put(game, 1, 100);
  put(game, 1, 130);
  run(game, 1.3);
  put(game, 1, 300);
  put(game, 1, 330);
  run(game, 0.3);
  assert.equal(game.score, 20);
});

test('同時に候補があっても、1 回の計算でくっつくのは、いちばん近い 1 組だけ', () => {
  const world = new World();
  for (const x of [100, 131.2, 161.5]) world.add(1, x, 577).age = 1;
  const made = world.step(0);
  assert.equal(made?.level, 2);
  assert.equal(world.nuts.length, 2);
  assert.ok(Math.abs(made!.x - 146.35) < 0.5, '近い右の 2 つがくっつく');
});

test('ふゆごもりの実：640 点 → 割れて 1000 点となかま。段階 8 どうしはくっつかない', () => {
  const game = started();
  put(game, 7, 160);
  put(game, 7, 316);
  run(game, 0.5);
  assert.deepEqual([game.score, game.best, game.friends], [640, 8, 0]);
  run(game, 0.7);
  assert.deepEqual([game.score, game.friends, game.world.nuts.length], [1640, 1, 0]);
  assert.equal(game.hatches[0]?.friend, 'shimaenaga');
  const world = new World();
  world.add(8, 156, 496).age = 1;
  world.add(8, 324, 496).age = 1;
  for (let i = 0; i < 50; i++) assert.equal(world.step(0), null);
});

test('北風：13 個で予告、15 個でふく。向きは交互で、終わるまで落とせない', () => {
  const game = started();
  dropUntil(game, 12);
  assert.equal(game.windNotice, null);
  dropUntil(game, 13);
  assert.deepEqual([game.windNotice?.left, game.windDir], [2, 1]);
  dropUntil(game, 14);
  assert.equal(game.windNotice?.left, 1);
  dropUntil(game, 15);
  game.world.nuts = [];
  const nut = put(game, 1, 240);
  run(game, 0.8);
  assert.ok(!game.blowing && !game.canDrop && Math.abs(nut.x - 240) < 1);
  run(game, 1.4);
  assert.ok(nut.x > 300, '右へ寄る');
  assert.equal(game.canDrop, false);
  run(game, 0.6);
  assert.equal(game.canDrop, true);
  dropUntil(game, 45);
  assert.equal(game.windDir, -1);
});

test('リス：27 個で来て、30 個でいちばん上の実をもらう。お礼は 3 倍', () => {
  const game = started();
  dropUntil(game, 26);
  while (!game.canDrop) game.step();
  game.world.nuts = [];
  game.queue[0] = 1;
  put(game, 4, 100);
  put(game, 6, 300);
  game.drop();
  assert.equal(game.visitor?.want, 4, 'すばこにある段階 2〜4 から選ぶ');
  dropUntil(game, 30);
  game.world.nuts = [];
  const low = put(game, 4, 100);
  const high = put(game, 4, 300, 400);
  const before = game.score;
  assert.deepEqual(game.wanted, [low, high], '同じ種類の実すべてに印を付ける');
  // 落ちてくっつかないように、下で支える
  put(game, 6, 300);
  run(game, 0.95);
  assert.equal(game.score - before, 120);
  assert.ok(game.world.nuts.includes(low) && !game.world.nuts.includes(high));
  assert.equal(game.visitor?.mood, 'happy');
  run(game, 0.6);
  assert.equal(game.canDrop, true);
});

test('リス：ほしい実がなければ、しょんぼりして帰るだけ', () => {
  const game = started();
  dropUntil(game, 30);
  game.world.nuts = [];
  put(game, 5, 200);
  const before = game.score;
  run(game, 1);
  assert.deepEqual([game.visitor?.mood, game.score, game.world.nuts.length], ['sad', before, 1]);
});

test('こぐま：2 回目のおねだりに来て、いちばん多い種類の実をぜんぶ持っていく', () => {
  const game = started();
  dropUntil(game, 56);
  game.world.nuts = [];
  put(game, 2, 90);
  put(game, 2, 390);
  put(game, 4, 240);
  game.queue[0] = 1;
  while (!game.canDrop) game.step();
  game.drop();
  assert.deepEqual([game.visitor?.who, game.visitor?.want], ['kuma', 2]);
  dropUntil(game, 60);
  game.world.nuts = [];
  put(game, 2, 90);
  put(game, 2, 240);
  put(game, 2, 390);
  const other = put(game, 5, 165);
  const before = game.score;
  run(game, 0.95);
  assert.deepEqual([game.visitor?.mood, game.visitor?.gifts.length], ['happy', 3]);
  assert.equal(game.score - before, 90, '1 つごとに 30 点');
  assert.deepEqual(game.world.nuts, [other], 'ほかの種類は取らない');
  run(game, 0.6);
  assert.equal(game.canDrop, true);
});

test('こぐま：点のないナナカマドでも、1 つ 30 点のお礼をくれる', () => {
  const game = started();
  dropUntil(game, 57);
  game.world.nuts = [];
  for (const x of [90, 240, 390]) put(game, 1, x);
  game.visitor = { who: 'kuma', want: 1, mood: 'ask', t: 0, gifts: [] };
  game.event = { kind: 'visit', t: 0 };
  const before = game.score;
  run(game, 0.95);
  assert.deepEqual([game.score - before, game.world.nuts.length], [90, 0]);
});

test('こぐま：ほしい実がなければ、しょんぼりして帰るだけ', () => {
  const game = started();
  dropUntil(game, 60);
  game.world.nuts = [];
  put(game, 5, 200);
  const before = game.score;
  run(game, 1);
  assert.deepEqual([game.visitor?.who, game.visitor?.mood, game.score, game.world.nuts.length], ['kuma', 'sad', before, 1]);
});

test('あふれ：線の上に続けて 2 秒でおしまい。下にもどれば 0 から', () => {
  const world = new World();
  const n = world.add(1, 200, BOX.top);
  n.touched = true;
  n.age = 0.5;
  const watch = (seconds: number, frozen = false): number => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) world.watchOverflow(frozen);
    return n.over;
  };
  assert.equal(watch(1), 0, '落としてから 1 秒は見ない');
  n.age = 2;
  assert.ok(Math.abs(watch(1) - 1) < 0.01);
  assert.ok(Math.abs(watch(1, true) - 1) < 0.01, '北風のあいだは止まる');
  n.y = 400;
  assert.equal(watch(0.1), 0);

  const game = started();
  const stuck = put(game, 1, 200);
  stuck.age = 0;
  const hold = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      Object.assign(stuck, { x: 200, y: 230, vx: 0, vy: 0 });
      game.update(STEP);
    }
  };
  hold(1 + OVERFLOW_TIME - 0.1);
  assert.ok(game.phase === 'playing' && game.warning);
  hold(0.2);
  assert.equal(game.phase, 'ending');
});

/** あふれさせて、結果まで進める。 */
function toResult(game: Game): void {
  const n = put(game, 1, 200, 230);
  n.age = 5;
  n.over = OVERFLOW_TIME;
  n.vy = -1500 * STEP;
  game.step();
  assert.equal(game.phase, 'ending');
}

test('操作：はなすと落ち、上の帯ではなすと落とさない。待ち時間・取り消しでも落とさない', () => {
  const game = started();
  game.pointerDown(100, 900); // キャンバスの下の余白
  game.pointerMove(300, 900);
  assert.equal(game.holdX, 300);
  game.pointerUp(300, 900);
  assert.deepEqual([game.drops, game.world.nuts[0]!.x], [1, 300]);
  game.pointerDown(100, 400);
  game.pointerUp(100, 400);
  assert.equal(game.drops, 1, '0.5 秒は次を落とせない');
  run(game, DROP_COOLDOWN + 0.02);
  game.pointerDown(100, 400);
  game.pointerMove(100, 40);
  assert.equal(game.cancelling, true);
  game.pointerUp(100, 40);
  assert.equal(game.drops, 1, 'やめる');
  game.pointerDown(-50, 400);
  assert.equal(game.holdX, BOX.left + NUTS[game.holding]!.r, '壁の内側で止まる');
  game.pointerCancel();
  game.pointerUp(100, 400);
  assert.equal(game.drops, 1, '取り消された指では落とさない');
});

test('タッチ：触っても動かず、指を動かした分だけ動く。壁に当たっても、指を返せばすぐ動く', () => {
  const game = started();
  const from = game.holdX;
  game.pointerDown(400, 900, true);
  assert.equal(game.holdX, from, '触っただけでは動かない');
  game.pointerMove(360, 900, true);
  assert.equal(game.holdX, from - 40);
  game.pointerUp(350, 900, true);
  assert.deepEqual([game.drops, game.world.nuts[0]!.x], [1, from - 50]);
  run(game, DROP_COOLDOWN + 0.02);
  game.pointerDown(60, 900, true);
  assert.equal(game.holdX, from - 50, '前に落とした場所から始まる');
  game.pointerMove(-400, 900, true);
  const wall = BOX.left + NUTS[game.holding]!.r;
  assert.equal(game.holdX, wall);
  game.pointerMove(-370, 900, true);
  assert.equal(game.holdX, wall + 30);
  // 指を置いたままポーズになったら、その指ではもう動かない
  game.interrupt();
  game.togglePause();
  game.pointerMove(300, 900, true);
  game.pointerUp(300, 900, true);
  assert.deepEqual([game.holdX, game.drops], [wall + 30, 1]);
});

test('ポーズ：❚❚ で止まり、つづけるを押した指では落とさない。割りこみは再開しない', () => {
  const game = started();
  game.pointerDown(20, 20);
  game.pointerUp(20, 20);
  assert.equal(game.phase, 'paused');
  const { box } = PAUSE_MENU[0]!;
  game.pointerDown(box.x + 9, box.y + 9);
  game.pointerUp(box.x + 9, box.y + 9);
  assert.deepEqual([game.phase, game.drops], ['playing', 0]);
  game.pointerDown(200, 400);
  game.interrupt();
  game.interrupt();
  assert.equal(game.phase, 'paused');
  game.pointerUp(200, 400);
  assert.deepEqual([game.phase, game.drops], ['paused', 0]);
});

test('結果：落とす操作の続きでは飛ばさない。もういちど・タイトルへ', () => {
  const game = started();
  const { again, title } = RESULT_BUTTONS;
  toResult(game);
  game.pointerDown(again.x + 9, again.y + 9);
  game.confirm('space');
  assert.equal(game.phase, 'ending');
  run(game, ENDING_TIME + 0.5);
  assert.equal(game.phase, 'result');
  game.pointerUp(again.x + 9, again.y + 9);
  assert.equal(game.phase, 'result', '前から押していた指は使わない');
  game.pointerDown(again.x + 9, again.y + 9);
  game.pointerUp(again.x + 9, again.y + 9);
  assert.deepEqual([game.phase, game.score, game.drops], ['playing', 0, 0]);
  toResult(game);
  run(game, ENDING_TIME + 0.5);
  game.pointerDown(title.x + 9, title.y + 9);
  game.pointerUp(title.x + 9, title.y + 9);
  assert.equal(game.phase, 'title');
});

test('自動プレイは、同じ種なら同じ結果になる', () => {
  assert.deepEqual(playOnce('normal', 5), playOnce('normal', 5));
});

test('配信先への知らせ：遊んでいるあいだだけ開始。広告は結果からタイトルへもどるときだけ', () => {
  const log: string[] = [];
  const life = new Lifecycle({
    gameplayStart: () => log.push('start'),
    gameplayStop: () => log.push('stop'),
    adBreak: (p: string) => log.push(p)
  });
  for (const phase of ['title', 'playing', 'playing', 'paused', 'playing', 'ending', 'result', 'playing', 'ending', 'result', 'title', 'playing', 'paused', 'title'] as const) life.sync({ phase });
  assert.deepEqual(log, ['start', 'stop', 'start', 'stop', 'start', 'stop', 'game_over', 'start', 'stop']);
});

test('ハイスコア：更新したときだけ保存し、保存に失敗しても遊べる', async () => {
  const game = started();
  const saved: number[] = [];
  game.onHiScore = (n) => saved.push(n);
  game.restoreHiScore(500);
  game.score = 400;
  toResult(game);
  assert.deepEqual([saved, game.newHiScore], [[], false]);
  game.start();
  game.score = 900;
  toResult(game);
  assert.deepEqual([saved, game.newHiScore], [[900], true]);

  const broken = { loadData: async () => { throw new Error('x'); }, saveData: async () => { throw new Error('x'); } } as unknown as Platform;
  const store = new HighScoreStore(broken, () => {});
  await store.load();
  await store.save(900);
});

test('自社サイトの保存キーは sakura-fuyujitaku.highscore.v1。CrazyGames とは分ける', async () => {
  const data = new Map<string, string>([['sakura-fuyujitaku.highscore.v1', '1234']]);
  Object.assign(globalThis, {
    localStorage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) }
  });
  assert.equal(await website.loadData(), '1234');
  await createBasic({ gameId: 'sakura-fuyujitaku', websiteSaveKey: 'sakura-fuyujitaku.highscore.v1' }).saveData('9');
  assert.equal(data.get('sakura-fuyujitaku.highscore.v1'), '1234');
});

test('辞書のキーと変数が日英でそろっている', () => {
  assert.deepEqual(compareDictionaries({ ja, en }), []);
});

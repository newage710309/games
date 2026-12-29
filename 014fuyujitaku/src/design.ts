// デザイン確認用：場面ごとの画面と、実・さくらちゃんの表情・リスとなかまの一覧を描く（開発時だけ使う）。
// 画面はゲーム本体の render() で描くので、本体を直せばここも変わる。
import { i18n, t as tr, type TextKey } from './i18n';
import { FRIENDS, Game, type GameAudio } from './game/game';
import { drawAnimal } from './game/guests';
import { drawNut, NUT_LINE } from './game/nuts';
import { render } from './game/render';
import { drawSakura, type SakuraOptions } from './game/sakura';
import { EVENT_DELAY, NUTS } from './game/tuning';
import { text } from './game/ui';

type Ctx = CanvasRenderingContext2D;
/** 段階・x・y・角度。 */
type Placed = readonly (readonly [number, number, number, number])[];

// 実の並びは、試作の物理で落として止まった位置
const S_PLAY: Placed = [[3,391,563,1.1],[1,216,577,-2.6],[1,283,500,1],[4,287,553,2.5],[2,81,571,0],[3,89,522,-0.6],[2,81,472,-1],[6,357,478,0.7],[2,280,445,-0.3],[7,190,488,0.5],[3,305,402,-0.8]];
const S_WIND: Placed = [[3,391,563,1.1],[1,216,577,-2.6],[1,283,503,0.6],[6,155,529,0.3],[4,264,553,1.9],[2,82,571,0],[3,89,465,-0.6],[5,248,448,0.9],[2,102,416,0],[4,161,427,0.3],[6,357,478,0.7],[1,306,419,0.8]];
const S_RISU: Placed = [[3,391,563,1.1],[5,327,516,1],[5,187,542,1.2],[3,263,563,3.4],[4,99,553,-0.4],[3,130,487,-0.2],[3,391,470,0.3],[1,262,519,0.1],[2,238,492,0.3],[2,81,496,-0.2],[1,173,479,-2.4]];
const S_KUMA: Placed = [...S_RISU, [1, 300, 470, 0.4]];
const S_FINAL: Placed = [[3,391,563,1.1],[1,232,577,-1.6],[1,353,541,3.4],[4,300,553,2.8],[3,89,454,-1.1],[4,179,553,0.8],[3,89,563,-0.5]];
const S_FULL: Placed = [[1,322,577,4.4],[1,405,577,1.6],[3,363,563,0.1],[7,223,514,0.5],[6,357,471,0.5],[4,112,553,0.3],[1,217,421,4.6],[1,75,448,0],[6,207,335,-1.1],[3,89,489,-0.5],[4,276,410,0],[5,134,422,0.1],[5,370,359,0.8],[4,303,301,-0.1],[3,89,357,0.1],[2,81,307,-0.3],[4,128,270,0.4],[1,256,274,1.4],[3,391,283,0.8],[2,212,251,0]];

const silent: GameAudio = { muted: false, toggleMute: () => false, play() {}, merge() {}, knock() {} };

/** 実を並べた、遊んでいる途中の場面。 */
function scene(nuts: Placed, score: number, best: number, queue: number[], x: number, change: (g: Game) => void = () => {}): Game {
  const g = new Game(silent, { seed: 1 });
  g.hiScore = 18400;
  g.time = 3.1;
  g.start();
  for (const [level, nx, ny, angle] of nuts) {
    const n = g.world.add(level, nx, ny);
    n.angle = angle;
    n.touched = true;
    n.age = 0.5;
  }
  Object.assign(g, { score, best, queue, drops: 4, showHowTo: false, carryR: NUTS[queue[0]!]!.r });
  g.pointerMove(x, 400);
  change(g);
  return g;
}

function result(score: number, friends: number, newHiScore: boolean): Game {
  return scene(S_FULL, score, 8, [2, 1], 240, (g) => Object.assign(g, { friends, newHiScore, phase: 'result', phaseTime: 1 }));
}

const SCREENS: Record<string, () => Game> = {
  title: () => Object.assign(new Game(silent), { hiScore: 18400, time: 3.1 }),
  howTo: () => scene([], 0, 1, [1, 1], 240, (g) => (g.showHowTo = true)),
  play: () =>
    scene(S_PLAY, 3500, 7, [3, 2], 305, (g) => {
      g.pops = [{ points: 320, times: 3, level: 7, x: 190, y: 488, t: 0.1 }];
      g.chainShow = { n: 3, x: 190, y: 410, t: 0.3 };
    }),
  wind: () =>
    scene(S_WIND, 2130, 6, [2, 1], 210, (g) => {
      g.drops = 15;
      g.event = { kind: 'wind', t: EVENT_DELAY + 0.4 };
    }),
  windSoon: () =>
    scene(S_WIND, 2130, 6, [2, 1], 210, (g) => {
      g.drops = 13;
      g.windCard = 1;
    }),
  windLast: () => scene(S_WIND, 2130, 6, [2, 1], 210, (g) => (g.drops = 44)),
  windComing: () =>
    scene(S_WIND, 2130, 6, [2, 1], 210, (g) => {
      g.drops = 15;
      g.event = { kind: 'wind', t: EVENT_DELAY * 0.7 };
    }),
  risu: () =>
    scene(S_RISU, 580, 5, [1, 3], 150, (g) => {
      g.drops = 28;
      g.visitor = { who: 'risu', want: 2, mood: 'ask', t: 5, gifts: [] };
    }),
  risuCard: () =>
    scene(S_RISU, 580, 5, [1, 3], 150, (g) => {
      g.drops = 27;
      g.visitor = { who: 'risu', want: 2, mood: 'ask', t: 1, gifts: [] };
    }),
  risuThanks: () =>
    scene(S_RISU, 610, 5, [1, 3], 150, (g) => {
      g.drops = 30;
      g.visitor = { who: 'risu', want: 2, mood: 'happy', t: 1.4, gifts: [{ x: 238, y: 480, angle: 0 }] };
    }),
  kumaCard: () =>
    scene(S_KUMA, 2610, 6, [2, 3], 150, (g) => {
      g.drops = 57;
      g.visitor = { who: 'kuma', want: 1, mood: 'ask', t: 1, gifts: [] };
    }),
  kuma: () =>
    scene(S_KUMA, 2610, 6, [2, 3], 150, (g) => {
      g.drops = 58;
      g.visitor = { who: 'kuma', want: 1, mood: 'ask', t: 5, gifts: [] };
    }),
  kumaNone: () =>
    scene(S_KUMA.filter(([level]) => level !== 1), 2610, 6, [2, 3], 150, (g) => {
      g.drops = 59;
      g.visitor = { who: 'kuma', want: 1, mood: 'ask', t: 5, gifts: [] };
    }),
  kumaThanks: () =>
    scene(S_KUMA.filter(([level]) => level !== 1), 2700, 6, [2, 3], 150, (g) => {
      g.drops = 60;
      g.visitor = { who: 'kuma', want: 1, mood: 'happy', t: 1.4, gifts: S_KUMA.filter(([level]) => level === 1).map(([, x, y]) => ({ x, y, angle: 0 })) };
    }),
  risuNone: () =>
    scene(S_RISU.filter(([level]) => level !== 2), 580, 5, [1, 3], 380, (g) => {
      g.drops = 29;
      g.visitor = { who: 'risu', want: 2, mood: 'ask', t: 5, gifts: [] };
    }),
  final: () =>
    scene(S_FINAL, 8070, 8, [2, 1], 130, (g) => {
      g.hatches = [{ friend: 'shimaenaga', x: 246, y: 436, angle: 0, t: 0.28 }];
      g.banners = [{ banner: { kind: 'friend', friend: 'shimaenaga' }, t: 0.3 }];
    }),
  danger: () =>
    scene(S_FULL, 14440, 8, [2, 1], 330, (g) => {
      const n = g.world.nuts[g.world.nuts.length - 1]!;
      n.over = 0.7;
      g.danger = n;
    }),
  over: () => result(14660, 1, false),
  clear: () => result(26400, 3, true),
  pause: () => scene(S_PLAY, 3500, 7, [3, 2], 305, (g) => (g.phase = 'paused'))
};

function plain(ctx: Ctx, w: number, h: number): void {
  ctx.fillStyle = '#f7ead0';
  ctx.fillRect(0, 0, w, h);
}

function nutSheet(ctx: Ctx): void {
  plain(ctx, 480, 596);
  for (const [lv, x, y] of [[1, 42, 78], [2, 112, 78], [3, 194, 78], [4, 294, 78], [5, 410, 78], [6, 88, 242], [7, 244, 242], [8, 126, 446]] as const) {
    drawNut(ctx, lv, x, y);
    const under = y + NUTS[lv]!.r + 15;
    text(ctx, `${lv} ${tr(`nut${lv}` as TextKey)}`, x, under, 14, NUT_LINE);
    text(ctx, `半径 ${NUTS[lv]!.r}`, x, under + 17, 13, '#8a6446');
  }
  drawNut(ctx, 8, 290, 446, 54, -0.05, 0.4);
  drawNut(ctx, 8, 410, 446, 54, 0.08, 1);
  text(ctx, 'ひびが 入る', 290, 518, 14, NUT_LINE);
  text(ctx, 'われる 直前', 410, 518, 14, NUT_LINE);
}

function sakuraSheet(ctx: Ctx): void {
  plain(ctx, 480, 300);
  const list: [string, SakuraOptions, number][] = [
    ['はこぶ', { spread: 0.75 }, 3],
    ['おとした 直後', { spread: 0.4 }, 0],
    ['2れんさ 以上', { spread: 0.75, eyes: 'happy', beakOpen: true }, 0],
    ['あふれそう', { spread: 0.75, eyes: 'shock' }, 0],
    ['きたかぜ', { spread: 0.75, eyes: 'squint', rotate: 0.2 }, 0],
    ['けっか（120日 未満）', { eyes: 'sad', squash: 0.07 }, 0],
    ['けっか（120日 以上）', { eyes: 'happy', beakOpen: true }, 0]
  ];
  list.forEach(([label, look, nut], k) => {
    const low = k >= 4;
    const x = low ? 80 + (k - 4) * 160 : 60 + k * 120;
    const y = low ? 220 : 60;
    drawSakura(ctx, x, y, { scale: 1.6, shadow: false, ...look });
    if (nut > 0) drawNut(ctx, nut, x, y + 56);
    text(ctx, label, x, y + (low ? 58 : 108), 14, NUT_LINE, 'center', low ? 150 : 114);
  });
}

function friendSheet(ctx: Ctx): void {
  plain(ctx, 480, 306);
  (['risu', 'kuma'] as const).forEach((who, w) =>
    ([['normal', 'おねだり'], ['happy', 'もらった'], ['puzzled', 'なかった']] as const).forEach(([mood, label], k) => {
      const x = 42 + (w * 3 + k) * 79;
      drawAnimal(ctx, x, 116, who, { scale: 1.7, mood });
      text(ctx, `${who === 'risu' ? 'リス' : 'こぐま'}：${label}`, x, 140, 12, NUT_LINE, 'center', 76);
    })
  );
  FRIENDS.forEach((kind, k) => {
    const x = 46 + k * 92;
    drawAnimal(ctx, x, 262, kind, { scale: 1.8, mood: 'happy' });
    text(ctx, `${k + 1} ${tr(kind)}`, x, 286, 13, NUT_LINE);
  });
}

function show(caption: string, w: number, h: number, draw: (ctx: Ctx) => void): void {
  const figure = document.createElement('figure');
  const canvas = document.createElement('canvas');
  const zoom = Math.max(2, window.devicePixelRatio || 1);
  canvas.width = w * zoom;
  canvas.height = h * zoom;
  canvas.id = caption;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(zoom, zoom);
  draw(ctx);
  const label = document.createElement('figcaption');
  label.textContent = caption;
  figure.append(canvas, label);
  document.querySelector('main')!.append(figure);
}

for (const lang of ['ja', 'en']) {
  i18n.setLang(lang, 'ja');
  for (const [name, make] of Object.entries(SCREENS)) show(`${lang}-${name}`, 480, 640, (ctx) => render(ctx, make()));
  if (lang === 'ja') {
    show('nuts', 480, 596, nutSheet);
    show('sakura', 480, 300, sakuraSheet);
    show('friends', 480, 306, friendSheet);
  }
}

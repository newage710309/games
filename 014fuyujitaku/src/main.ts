import './style.css';
import { HighScoreStore } from '@shared/highscore';
import { translateDocument } from '@shared/i18n';
import { setupPortalPage } from '@shared/portal';
import { Suspender } from '@shared/suspender';
import { i18n, t } from './i18n';
import { platform } from './platform';
import { HEIGHT, WIDTH } from './game/constants';
import { Audio } from './game/audio';
import { Game } from './game/game';
import { attachInput } from './game/input';
import { Lifecycle } from './game/lifecycle';
import { render } from './game/render';
import { MAX_FRAME } from './game/tuning';
import { COLOR, text } from './game/ui';

const canvasEl = document.querySelector<HTMLCanvasElement>('#game');
if (canvasEl === null) throw new Error('#game canvas が見つかりません');
const canvas: HTMLCanvasElement = canvasEl;

const context = canvas.getContext('2d', { alpha: false });
if (context === null) throw new Error('2D コンテキストを取得できません');
const ctx: CanvasRenderingContext2D = context;

/**
 * 描画倍率の上限。大画面 × 高 DPI で実ピクセルが増えすぎると重くなるので、
 * 論理サイズ（480×640）の 3.5 倍で頭打ちにする。
 */
const MAX_RENDER_SCALE = 3.5;

/**
 * 実ピクセル数を「画面上の表示サイズ × DPI」に合わせる。拡大表示してもぼやけない。
 * ゲームの座標は常に 480×640 のまま、setTransform で倍率だけを掛ける。
 */
function resizeBackingStore(): void {
  const dpr = window.devicePixelRatio || 1;
  const cssWidth = canvas.clientWidth || WIDTH;
  const scale = Math.min((cssWidth * dpr) / WIDTH, MAX_RENDER_SCALE);
  const w = Math.round(WIDTH * scale);
  const h = Math.round(HEIGHT * scale);
  const resized = canvas.width !== w || canvas.height !== h;
  if (resized) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  // 大きさを変えるとキャンバスが消える。止まっているあいだは次のフレームが来ないので、ここで描きなおす
  if (resized) redraw?.();
}

/** 今の画面を描く（読み込み中は読み込み画面）。 */
let redraw: (() => void) | undefined;

resizeBackingStore();
new ResizeObserver(resizeBackingStore).observe(canvas);
window.addEventListener('resize', resizeBackingStore);

const audio = new Audio();
const game = new Game(audio);
const lifecycle = new Lifecycle(platform);
const highScore = new HighScoreStore(platform, (score) => game.restoreHiScore(score));
game.onHiScore = (score) => void highScore.save(score);

function applyLanguage(lang: string | null): void {
  i18n.setLang(lang, platform.defaultLang);
  translateDocument(i18n, 'docTitle', canvas, 'canvasLabel');
}
game.onLanguage = () => {
  applyLanguage(i18n.lang === 'ja' ? 'en' : 'ja');
  platform.saveLanguage(i18n.lang);
};

const suspender = new Suspender({
  onSuspend: () => {
    // 遊んでいる最中ならポーズ画面にする。復帰しても、つづけるかどうかはプレイヤーが決める
    game.interrupt();
    lifecycle.sync(game);
    audio.setSuspended(true);
    redraw?.();
    cancelAnimationFrame(frameId);
  },
  onResume: () => {
    audio.setSuspended(false);
    if (started) startLoop();
  },
  onMute: (muted) => audio.setPlatformMuted(muted)
});

/** 操作の受けつけを始める。 */
function attach(): void {
  attachInput(canvas, {
    onDown: (x, y, touch) => !suspender.suspended && game.pointerDown(x, y, touch),
    onMove: (x, y, touch) => game.pointerMove(x, y, touch),
    onUp: (x, y, touch) => !suspender.suspended && game.pointerUp(x, y, touch),
    onCancel: () => game.pointerCancel(),
    onAxis: (dir) => game.setAxis(dir),
    onConfirm: (key) => !suspender.suspended && game.confirm(key),
    onAction: (action) => {
      if (suspender.suspended) return;
      if (action === 'pause') game.togglePause();
      else game.toggleMute();
    },
    onAnyInput: () => audio.unlock()
  });
}

if (import.meta.env.DEV) {
  // 開発時のみ、コンソールから状態を覗いたり、場面を作ったりできるようにする。
  Object.assign(window, { __game: game, __Game: Game, __render: () => render(ctx, game) });
}

let last = 0;
let frameId = 0;
/** 読み込みが済んで、ゲームが動き始めたか。 */
let started = false;

function frame(now: number): void {
  // 時間が飛んでも、1 回の描画で進めるのは MAX_FRAME まで
  const dt = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  frameId = requestAnimationFrame(frame);
  game.update(Math.max(0, dt));
  render(ctx, game);
  lifecycle.sync(game);
}

function startLoop(): void {
  cancelAnimationFrame(frameId);
  last = performance.now();
  frameId = requestAnimationFrame(frame);
}

const nextFrame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));

async function boot(): Promise<void> {
  if (platform.portal) {
    // 言語がまだ決まっていないので、どの言語でも通じる文字だけ
    redraw = () => {
      ctx.fillStyle = COLOR.bg;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      text(ctx, 'Loading…', WIDTH / 2, HEIGHT / 2, 20, COLOR.ink);
    };
    redraw();
  }
  await platform.init(suspender);
  if (platform.portal) {
    await nextFrame();
    platform.firstFrameReady();
  }
  applyLanguage(await platform.language());
  await highScore.load();
  redraw = () => render(ctx, game);
  redraw();
  attach();
  started = true;
  if (!suspender.suspended) startLoop();
  await nextFrame();
  platform.gameReady();
}

// 「ゲーム一覧」リンクは、遊んでいる最中の押しまちがいで抜けないように確認してから移動する。
document.querySelectorAll<HTMLAnchorElement>('.to-menu').forEach((link) => {
  link.addEventListener('click', (e) => {
    if (!window.confirm(t('confirmMenu'))) e.preventDefault();
  });
});

if (platform.portal) setupPortalPage();
void boot();

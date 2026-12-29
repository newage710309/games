// タイトル・結果・ポーズの画面。
import { t as tr, type TextKey } from '../i18n';
import { HEIGHT, WIDTH } from './constants';
import { isTouchDevice, prefersReducedMotion } from './device';
import { FRIENDS, PAUSE_MENU, RESULT_BUTTONS, type Game } from './game';
import { drawAnimal } from './guests';
import { drawGauge, drawTip } from './hud';
import { drawNut, drawNutIcon } from './nuts';
import { drawSakura, drawSakuraFlower } from './sakura';
import { drawBackground, drawBox, drawRim } from './scene';
import { GOAL_DAYS } from './tuning';
import { blink, COLOR, drawButton, num, outlinedText, rr, text } from './ui';

type Ctx = CanvasRenderingContext2D;

/** タイトルの実：段階・x・y・角度。 */
export const TITLE_NUTS: readonly (readonly [number, number, number, number])[] = [
  [7, 140, 514, 0.3],
  [5, 268, 542, 0],
  [4, 357, 553, 0.4],
  [3, 344, 486, 0.2],
  [2, 399, 512, 0],
  [6, 248, 430, 0.2],
  [1, 405, 476, 0],
  [3, 318, 434, 0.1],
  [2, 82, 434, 0.2]
];

export function drawTitleScreen(ctx: Ctx, t: number, hiScore: number): void {
  const calm = prefersReducedMotion();
  drawBackground(ctx, t);
  drawBox(ctx);
  for (const [lv, x, y, a] of TITLE_NUTS) drawNut(ctx, lv, x, y, undefined, a);
  drawRim(ctx, false);
  ctx.fillStyle = 'rgba(10,18,38,0.82)';
  ctx.fillRect(0, 0, WIDTH, 32);
  text(ctx, tr('maker'), 240, 16, 12, COLOR.muted);
  rr(ctx, 40, 44, 400, 122, 16);
  ctx.fillStyle = 'rgba(15,23,48,0.88)';
  ctx.fill();
  outlinedText(ctx, tr('titleTop'), 240, 74, 26, '#ffffff', '#2a3668', 360);
  outlinedText(ctx, tr('titleMain'), 240, 126, 52, '#f8c3d2', '#8a2f52', 360);
  drawSakura(ctx, 248, 334, { scale: 2.1, eyes: 'happy', shadow: false, squash: calm ? 0 : Math.sin(t * 3) * 0.03 });
  drawAnimal(ctx, 442, 230, 'risu', { scale: 0.95 });
  drawTip(ctx, tr('howTo'), 204);
  ctx.fillStyle = 'rgba(10,18,38,0.88)';
  ctx.fillRect(0, 566, WIDTH, 74);
  if (calm || blink(t, 0.7)) text(ctx, tr(isTouchDevice() ? 'startTouch' : 'startPc'), 240, 591, 21, '#ffffff', 'center', 440);
  text(ctx, `${tr('hiScore')} ${num(hiScore)}`, 240, 619, 15, COLOR.pink);
}

/** 板の上に並ぶなかまの、真ん中からの位置。 */
const FRIEND_SLOTS = [-62, 62, -118, 118, 170] as const;

export function drawResultScreen(ctx: Ctx, game: Game): void {
  const { score, days, best, friends } = game;
  const ready = days >= GOAL_DAYS;
  const appear = prefersReducedMotion() ? 1 : Math.min(1, game.phaseTime / 0.25);
  ctx.save();
  ctx.globalAlpha = appear;
  ctx.fillStyle = 'rgba(8,14,32,0.62)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.translate(0, (1 - appear) * 24);
  rr(ctx, 30, 126, 420, 398, 20);
  ctx.fillStyle = 'rgba(15,23,48,0.96)';
  ctx.fill();
  ctx.strokeStyle = ready ? COLOR.accent : '#4f6aa8';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (ready) {
    FRIENDS.slice(0, friends).forEach((kind, k) => {
      drawAnimal(ctx, 240 + FRIEND_SLOTS[k]!, 126, kind, { scale: 1.2, mood: 'happy', shadow: false });
    });
  }
  // 120 日に届いたら笑顔、届かなければ、がっかりして少ししぼむ
  drawSakura(ctx, 240, 96, { scale: 1.9, eyes: ready ? 'happy' : 'sad', beakOpen: ready, squash: ready ? 0 : 0.07, shadow: false });

  outlinedText(ctx, tr(ready ? 'overGoal' : 'overFull'), 240, 164, 31, ready ? '#ffd9e5' : '#ffffff', ready ? '#8a2f52' : '#2a3668', 380);
  text(ctx, tr('resultDays', { n: num(days) }), 240, 214, 26, '#fff3b8', 'center', 380);
  drawGauge(ctx, 70, 238, 340, 18, days / GOAL_DAYS);
  drawSakuraFlower(ctx, 410, 247, 15);
  text(ctx, tr('goalDays'), 410, 272, 13, COLOR.muted, 'right');

  const label = (key: TextKey, y: number): void => text(ctx, tr(key), 70, y, 17, COLOR.muted, 'left', 170);
  label('score', 306);
  text(ctx, num(score), 410, 306, 30, '#ffffff', 'right', 180);
  label('hiScore', 342);
  if (game.newHiScore) text(ctx, tr('newHiScore'), 410, 342, 19, '#ffb3cb', 'right', 180);
  else text(ctx, num(game.hiScore), 410, 342, 19, COLOR.ink, 'right', 180);
  label('bestNut', 382);
  drawNutIcon(ctx, best, 394, 382, 17);
  text(ctx, tr(`nut${best}` as TextKey), 368, 382, 16, COLOR.ink, 'right', 130);
  label('friendsFound', 420);
  text(ctx, tr('friendsCount', { n: friends }), 410, 420, 19, COLOR.ink, 'right');
  drawButton(ctx, tr('again'), RESULT_BUTTONS.again, true);
  drawButton(ctx, tr('toTitle'), RESULT_BUTTONS.title, false);
  ctx.restore();
}

export function drawPauseScreen(ctx: Ctx, muted: boolean): void {
  ctx.fillStyle = 'rgba(8,14,32,0.8)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  outlinedText(ctx, tr('paused'), 240, 170, 40, '#ffffff', '#2a3668');
  const label = {
    resume: tr('resume'),
    sound: tr(muted ? 'soundOff' : 'soundOn'),
    language: tr('language'),
    title: tr('toTitle')
  };
  for (const { id, box } of PAUSE_MENU) drawButton(ctx, label[id], box, id === 'resume');
}

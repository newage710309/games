// 宣伝用の素材（OGP 画像と、インスタのストーリー用の縦動画のコマ）を作る（開発時だけ使う。ビルドには含めない）。
// promo.html を開き、コンソールから __makeOg() / __makeVideo() を呼ぶ。できた画像は、ローカルの受け取り用サーバー
// （http://localhost:5191/<ファイル名> に POST すると保存するもの）へ送る。動画は tools/promo.ts で音をつけて MP4 にする。
//
// ボットにゲームそのもの（Game・render）を遊ばせ、見せ場を探してから、そこだけをコマに描く。

import { t as tr } from './i18n';
import { choose } from './game/bot';
import { BOX, HEIGHT, WIDTH } from './game/constants';
import { FRIENDS, Game, seededRandom, type GameAudio } from './game/game';
import { knockTone, mergeTones, TONES, type Tone } from './game/audio';
import { drawAnimal } from './game/guests';
import { drawNut } from './game/nuts';
import { render } from './game/render';
import { drawSakura } from './game/sakura';
import { drawBackground, drawBox, drawRim } from './game/scene';
import { TITLE_NUTS } from './game/screens';
import { outlinedText, rr, text } from './game/ui';

const SERVER = 'http://localhost:5191/';

async function post(name: string, data: string): Promise<void> {
  await fetch(SERVER + encodeURIComponent(name), { method: 'POST', body: data });
}

// --- OGP（1200×630） -----------------------------------------------------------------

export async function makeOg(): Promise<void> {
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 630;
  const ctx = c.getContext('2d')!;
  ctx.save();
  ctx.translate(0, -610);
  ctx.scale(2.5, 2.5);
  drawBackground(ctx, 3.1);
  ctx.restore();
  // 右：実のつまったすばこと、さくらちゃん・リス・こぐま
  ctx.save();
  ctx.translate(548, -228);
  ctx.scale(1.4, 1.4);
  drawBox(ctx);
  for (const [lv, x, y, a] of TITLE_NUTS) drawNut(ctx, lv, x, y, undefined, a);
  drawRim(ctx, false);
  drawSakura(ctx, 248, 334, { scale: 2.4, eyes: 'happy', beakOpen: true, shadow: false });
  drawAnimal(ctx, 420, 231, 'risu', { scale: 1.15, mood: 'happy' });
  drawAnimal(ctx, 66, 231, 'kuma', { scale: 1.2, mood: 'happy' });
  ctx.restore();
  // 左：タイトルと、なかま
  rr(ctx, 44, 40, 520, 250, 22);
  ctx.fillStyle = 'rgba(15,23,48,0.9)';
  ctx.fill();
  outlinedText(ctx, tr('titleTop'), 304, 106, 46, '#ffffff', '#2a3668');
  outlinedText(ctx, tr('titleMain'), 304, 196, 88, '#f8c3d2', '#8a2f52');
  text(ctx, tr('howTo'), 304, 262, 25, '#d5e2fb');
  outlinedText(ctx, '120日ぶん あつめて ふゆを こそう', 304, 354, 29, '#fff3b8', '#1f2b56');
  outlinedText(ctx, 'ブラウザで すぐ遊べる', 304, 404, 29, '#ffffff', '#1f2b56');
  FRIENDS.forEach((kind, k) => drawAnimal(ctx, 92 + k * 106, 590, kind, { scale: 2.5, mood: 'happy' }));
  await post('og.jpg', c.toDataURL('image/jpeg', 0.9));
}

// --- 動画（1080×1920・30fps） -----------------------------------------------------------

const FPS = 30;
const VW = 1080;
const VH = 1920;
const GAME_Y = 240;
const GS = VW / WIDTH;

/** 音のきっかけ。sustain は音量を保つ割合（src/game/audio.ts と同じ）。 */
interface SoundEvent {
  t: number;
  sustain: number;
  tones: Tone[];
}

/** 見せ場：ボットの種と、始まり・終わりのコマ。 */
interface Clip {
  seed: number;
  from: number;
  to: number;
}

/** ボットに遊ばせる。人が指を動かすように、さくらちゃんをねらいまで滑らせてから落とす。 */
class Play {
  frame = 0;
  readonly game: Game;
  private readonly rand: () => number;
  private from = 240;
  private to: number | null = null;
  private slide = 0;

  constructor(seed: number, audio: GameAudio) {
    this.game = new Game(audio, { seed });
    this.rand = seededRandom(seed * 7 + 1);
    this.game.start();
    this.game.showHowTo = false;
  }

  tick(): void {
    const g = this.game;
    if (g.canDrop) {
      if (this.to === null) {
        this.from = g.holdX;
        this.to = Math.max(BOX.left, Math.min(BOX.right, choose(g, 'good', this.rand)));
        this.slide = 0;
      }
      this.slide += 1 / 11;
      const k = Math.min(1, this.slide);
      g.pointerMove(this.from + (this.to - this.from) * k * k * (3 - 2 * k), 400);
      if (this.slide >= 1.2) {
        g.drop();
        this.to = null;
      }
    }
    g.update(1 / FPS);
    this.frame++;
  }
}

const silent: GameAudio = { muted: true, toggleMute: () => true, play() {}, merge() {}, knock() {} };

/** 見せ場を探す。どれも、いちばん見ばえのする回を選ぶ。 */
export function findClips(seeds = 60): Record<'chain' | 'kuma' | 'risu' | 'hatch', Clip> {
  const best: Record<string, Clip & { value: number }> = {};
  const offer = (name: string, value: number, clip: Clip): void => {
    if (value > (best[name]?.value ?? 0)) best[name] = { ...clip, value };
  };
  for (let seed = 1; seed <= seeds; seed++) {
    const p = new Play(seed, silent);
    const g = p.game;
    let came = 0;
    let warned = -999;
    let chain = 0;
    let friends = 0;
    let mood = '';
    while (g.phase === 'playing' && p.frame < 150 * FPS) {
      p.tick();
      const f = p.frame;
      if (g.warning) warned = f;
      const calm = f - warned > 5 * FPS;
      if (g.chain > chain && g.chain >= 4 && calm && g.visitor === null && g.windNotice === null) offer('chain', g.chain * 10 + g.best, { seed, from: f - 75, to: f + 38 });
      chain = g.chain;
      const v = g.visitor;
      const now = v === null ? '' : v.mood;
      if (now !== mood && now === 'ask') came = f;
      if (now !== mood && now === 'happy' && calm) {
        const clip = { seed, from: v!.who === 'kuma' ? came - 2 : f - 32, to: f + 78 };
        if (v!.who === 'risu') offer('risu', v!.want * 10 + g.best, clip);
        else if (clip.to - clip.from < 7.5 * FPS) offer('kuma', v!.gifts.length * 10 + g.best, clip);
      }
      mood = now;
      if (g.friends > friends && calm && g.visitor === null) offer('hatch', 100 - g.world.nuts.length, { seed, from: f - 50, to: f + 62 });
      friends = g.friends;
    }
  }
  return best as unknown as Record<'chain' | 'kuma' | 'risu' | 'hatch', Clip>;
}

export async function makeVideo(): Promise<unknown> {
  const canvas = document.createElement('canvas');
  canvas.width = VW;
  canvas.height = VH;
  const ctx = canvas.getContext('2d')!;
  const screen = document.createElement('canvas');
  screen.width = VW;
  screen.height = HEIGHT * GS;
  const gctx = screen.getContext('2d', { alpha: false })!;
  gctx.setTransform(GS, 0, 0, GS, 0, 0);

  let frame = 0;
  let recording = false;
  const sounds: SoundEvent[] = [];
  let knocks: number[] = [];
  const add = (tones: Tone[], sustain: number): void => {
    if (recording) sounds.push({ t: frame / FPS, sustain, tones });
  };
  const audio: GameAudio = {
    muted: false,
    toggleMute: () => false,
    play: (name) => add(TONES[name], 0.55),
    merge: (level, chain) => add(mergeTones(level, chain), 0),
    knock: (level, strength) => {
      // ゲームと同じく、同時に鳴らすのは 3 つまで
      knocks = knocks.filter((end) => end > frame / FPS);
      if (!recording || knocks.length >= 3) return;
      const tone = knockTone(level, strength);
      knocks.push(frame / FPS + tone.dur);
      add([tone], 0);
    }
  };

  const shot = async (g: Game, bottom: string, headline = ''): Promise<void> => {
    const bg = ctx.createLinearGradient(0, 0, 0, VH);
    bg.addColorStop(0, '#1c2b5c');
    bg.addColorStop(1, '#0b1428');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VW, VH);
    render(gctx, g);
    ctx.drawImage(screen, 0, GAME_Y);
    if (headline !== '') outlinedText(ctx, headline, VW / 2, 124, 72, '#ffffff', '#2a3668');
    else {
      outlinedText(ctx, tr('titleTop'), VW / 2, 70, 44, '#ffffff', '#2a3668');
      outlinedText(ctx, tr('titleMain'), VW / 2, 158, 90, '#f8c3d2', '#8a2f52');
    }
    outlinedText(ctx, bottom, VW / 2, GAME_Y + HEIGHT * GS + 120, bottom.startsWith('rapid') ? 46 : 60, '#ffffff', '#2a3668', VW - 60);
    await post(`v_${String(frame).padStart(4, '0')}.jpg`, canvas.toDataURL('image/jpeg', 0.92));
    frame++;
  };

  const clips = findClips();
  const scenes = [
    [clips.chain, 'おなじ 実を くっつけて、れんさ！'],
    [clips.kuma, 'こぐまは ぜんぶ ほしいって！'],
    [clips.risu, 'リスには 1つ どうぞ'],
    [clips.hatch, '大きな 実から、なかまが！']
  ] as const;
  for (const [clip, words] of scenes) {
    const p = new Play(clip.seed, audio);
    while (p.frame < clip.from) p.tick();
    recording = true;
    while (p.frame < clip.to) {
      p.tick();
      await shot(p.game, words);
    }
    recording = false;
  }
  const title = new Game(audio);
  recording = true;
  add(TONES.start, 0.55);
  for (let i = 0; i < 2.8 * FPS; i++) {
    title.update(1 / FPS);
    await shot(title, 'rapid-apps.co.jp/games/014fuyujitaku/', 'ブラウザで すぐ遊べる！');
  }
  const json = JSON.stringify({ fps: FPS, frames: frame, sounds });
  await post('promo_sounds.json', 'data:application/json;base64,' + btoa(json));
  return { frames: frame, clips };
}

Object.assign(window, { __makeOg: makeOg, __makeVideo: makeVideo, __findClips: findClips });

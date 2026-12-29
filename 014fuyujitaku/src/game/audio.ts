// 効果音。008 の audio.ts をもとに、音の中身をふゆじたく用に入れかえたもの。
import { isTouchDevice } from './device';
import type { GameAudio, SoundName } from './game';
import { TOP_LEVEL } from './tuning';

/**
 * 全体の音量（0 = 無音、1 = 最大）。スマホの内蔵スピーカーは非力なので強め、
 * PC は同じ値だと大きすぎるので控えめにしている（ほかのゲームと同じ設定）。
 */
const MASTER_GAIN_TOUCH = 0.8;
const MASTER_GAIN_DESKTOP = 0.3;

const masterGain = (): number => (isTouchDevice() ? MASTER_GAIN_TOUCH : MASTER_GAIN_DESKTOP);

/** 立ち上がりを一瞬だけ鈍らせて、ブツッというクリックノイズを防ぐ。 */
const ATTACK = 0.006;
/** 音量を保つ区間の割合。すぐ減衰させると実効音量が下がって小さく聞こえる。 */
const SUSTAIN = 0.55;

export interface Tone {
  /** 発振器の周波数。noise のときはフィルターの中心周波数。 */
  freq: number;
  dur: number;
  type: OscillatorType | 'noise';
  gain: number;
  sweepTo?: number;
  /** 前の音との間を空ける秒数。 */
  gap?: number;
  /** 前の音と同時に鳴らす。 */
  with?: boolean;
}

const FANFARE: Tone[] = [
  { freq: 784, dur: 0.09, type: 'triangle', gain: 0.34 },
  { freq: 988, dur: 0.09, type: 'triangle', gain: 0.34 },
  { freq: 1175, dur: 0.09, type: 'triangle', gain: 0.34 },
  { freq: 1568, dur: 0.34, type: 'triangle', gain: 0.34 },
  { freq: 1175, dur: 0.34, type: 'triangle', gain: 0.2, with: true }
];

export const TONES: Record<SoundName, Tone[]> = {
  // ぽと
  drop: [{ freq: 520, dur: 0.09, type: 'triangle', gain: 0.24, sweepTo: 260 }],
  // ふゆごもりの実がゆれる（かたかた）
  rattle: Array.from({ length: 10 }, (_, k): Tone => ({ freq: 1500 + (k % 2) * 500, dur: 0.03, type: 'noise', gain: 0.12 + k * 0.012, gap: 0.045 })),
  // ぱかっ
  crack: [
    { freq: 2400, dur: 0.05, type: 'noise', gain: 0.45 },
    { freq: 320, dur: 0.12, type: 'triangle', gain: 0.4, sweepTo: 760, with: true }
  ],
  friend: [{ ...FANFARE[0]!, gap: 0.16 }, ...FANFARE.slice(1)],
  // 小さな風鈴
  chime: [
    { freq: 2093, dur: 0.22, type: 'sine', gain: 0.16 },
    { freq: 2637, dur: 0.4, type: 'sine', gain: 0.14 }
  ],
  // ひゅう
  gust: [
    { freq: 500, dur: 0.55, type: 'noise', gain: 0.3, sweepTo: 1300 },
    { freq: 1300, dur: 0.75, type: 'noise', gain: 0.3, sweepTo: 420 }
  ],
  // キキッ
  squirrel: [
    { freq: 1900, dur: 0.05, type: 'square', gain: 0.1, sweepTo: 2600 },
    { freq: 2000, dur: 0.07, type: 'square', gain: 0.1, sweepTo: 2800, gap: 0.05 }
  ],
  // 実を受けとってから、「あ・り・が・と・う」と 5 つ、小さく高い声で
  thanks: [
    { freq: 1319, dur: 0.07, type: 'triangle', gain: 0.24, sweepTo: 1568, gap: 0.5 },
    { freq: 1568, dur: 0.07, type: 'triangle', gain: 0.24, sweepTo: 1760, gap: 0.03 },
    { freq: 1319, dur: 0.07, type: 'triangle', gain: 0.24, sweepTo: 1568, gap: 0.03 },
    { freq: 1760, dur: 0.09, type: 'triangle', gain: 0.26, sweepTo: 2093, gap: 0.03 },
    { freq: 2093, dur: 0.22, type: 'triangle', gain: 0.26, sweepTo: 2349, gap: 0.03 }
  ],
  // こぐまが来た（小さく「がお」）
  bear: [
    { freq: 196, dur: 0.16, type: 'triangle', gain: 0.4, sweepTo: 294 },
    { freq: 294, dur: 0.24, type: 'triangle', gain: 0.4, sweepTo: 175, gap: 0.03 }
  ],
  // こぐまのお礼（もぐもぐ、のあとに明るい 3 音）
  feast: [
    { freq: 330, dur: 0.07, type: 'triangle', gain: 0.34, sweepTo: 247, gap: 0.5 },
    { freq: 330, dur: 0.07, type: 'triangle', gain: 0.34, sweepTo: 247, gap: 0.06 },
    { freq: 523, dur: 0.1, type: 'triangle', gain: 0.32, gap: 0.08 },
    { freq: 659, dur: 0.1, type: 'triangle', gain: 0.32 },
    { freq: 784, dur: 0.26, type: 'triangle', gain: 0.32 }
  ],
  sorry: [{ freq: 440, dur: 0.34, type: 'triangle', gain: 0.24, sweepTo: 262 }],
  // あふれそう（低いノック）
  alarm: [{ freq: 150, dur: 0.1, type: 'triangle', gain: 0.5, sweepTo: 100 }],
  // じゅんびが終わった（やさしい終止音）
  finish: [
    { freq: 659, dur: 0.2, type: 'triangle', gain: 0.28 },
    { freq: 587, dur: 0.2, type: 'triangle', gain: 0.28 },
    { freq: 523, dur: 0.6, type: 'triangle', gain: 0.28 },
    { freq: 392, dur: 0.6, type: 'sine', gain: 0.24, with: true }
  ],
  // しんきろく・120 日
  record: [
    { freq: 523, dur: 0.1, type: 'triangle', gain: 0.34 },
    { freq: 659, dur: 0.1, type: 'triangle', gain: 0.34 },
    { freq: 784, dur: 0.1, type: 'triangle', gain: 0.34 },
    { freq: 1047, dur: 0.16, type: 'triangle', gain: 0.34 },
    { freq: 784, dur: 0.1, type: 'triangle', gain: 0.34 },
    { freq: 1047, dur: 0.36, type: 'triangle', gain: 0.34 }
  ],
  start: [
    { freq: 523, dur: 0.08, type: 'triangle', gain: 0.34 },
    { freq: 784, dur: 0.14, type: 'triangle', gain: 0.34 }
  ],
  select: [{ freq: 988, dur: 0.05, type: 'triangle', gain: 0.35 }]
};

/** ハ長調の音階（ドから数えた段）を周波数にする。 */
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const noteOf = (step: number): number => 261.63 * 2 ** (Math.floor(step / 7) + SCALE[step % 7]! / 12);

/** 木琴のような音。段階が上がるほど低く太く、連鎖が進むほど音階を 1 つずつ上げる。 */
export function mergeTones(level: number, chain: number): Tone[] {
  const freq = noteOf((TOP_LEVEL - level) * 2 + 2 + Math.min(chain - 1, 9));
  const dur = 0.2 + level * 0.05;
  const tones: Tone[] = [
    { freq, dur, type: 'sine', gain: 0.5 },
    { freq: freq * 4, dur: 0.05, type: 'sine', gain: 0.14 }
  ];
  if (level >= 4) tones.push({ freq: freq / 2, dur: dur * 1.2, type: 'triangle', gain: 0.06 * level });
  return tones;
}

/** 小さな木の音。大きい実ほど低い。 */
export function knockTone(level: number, strength: number): Tone {
  const freq = 900 * 0.78 ** (level - 1);
  return { freq, dur: 0.05 + level * 0.008, type: 'triangle', gain: 0.06 + 0.16 * strength, sweepTo: freq * 0.7 };
}

/** 実がぶつかる音を同時に鳴らす数。 */
const MAX_KNOCKS = 3;

/** 音声ファイルを持たず WebAudio の発振器（とノイズ）だけで効果音を鳴らす。 */
export class Audio implements GameAudio {
  private ctx: AudioContext | null = null;
  /** 音はここに繋ぐ。destination には直接繋がない。 */
  private bus: AudioNode | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  /** プレイヤーが選んだ消音。 */
  muted = false;
  /** 配信先の消音。こちらが優先で、ゲーム内の設定では解除できない。 */
  private platformMuted = false;
  private suspended = false;
  /** 鳴っている「こつん」の、終わる時刻。 */
  private knocks: number[] = [];

  /** ユーザー操作のタイミングで呼ぶ（自動再生ポリシー対策）。 */
  unlock(): void {
    if (this.ctx === null) {
      const Ctor =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (typeof Ctor !== 'function') return;
      try {
        this.ctx = new Ctor();
        this.bus = this.buildBus(this.ctx);
        this.noise = this.buildNoise(this.ctx);
      } catch {
        this.ctx = null;
        this.bus = null;
        return;
      }
    }
    this.wake();
  }

  private wake(): void {
    if (this.ctx !== null && this.ctx.state !== 'running' && !this.suspended) void this.ctx.resume().catch(() => {});
  }

  /** 止まっているあいだは鳴っている途中の音も止める。 */
  setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    if (suspended) void this.ctx?.suspend().catch(() => {});
    else this.wake();
  }

  setPlatformMuted(muted: boolean): void {
    this.platformMuted = muted;
    if (this.master !== null) this.master.gain.value = muted ? 0 : masterGain();
  }

  /** マスター音量 → リミッター → 出力。音が重なってもクリップしない。 */
  private buildBus(ctx: AudioContext): AudioNode {
    const master = ctx.createGain();
    master.gain.value = this.platformMuted ? 0 : masterGain();
    this.master = master;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    master.connect(limiter).connect(ctx.destination);
    return master;
  }

  /** ホワイトノイズ（0.5 秒ぶん）。フィルターを通して効果音に混ぜる。 */
  private buildNoise(ctx: AudioContext): AudioBuffer {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  /** 鳴らせるときだけ、いまの時刻を返す。 */
  private now(): number | null {
    return this.muted || this.platformMuted || this.ctx?.state !== 'running' ? null : this.ctx.currentTime;
  }

  play(name: SoundName): void {
    const start = this.now();
    if (start === null) return;
    let at = start;
    let prev = start;
    for (const tone of TONES[name]) {
      at = (tone.with ? prev : at) + (tone.gap ?? 0);
      prev = at;
      this.sound(tone, at, SUSTAIN);
      at += tone.dur;
    }
  }

  merge(level: number, chain: number): void {
    const at = this.now();
    if (at === null) return;
    for (const tone of mergeTones(level, chain)) this.sound(tone, at, 0);
  }

  knock(level: number, strength: number): void {
    const at = this.now();
    if (at === null) return;
    this.knocks = this.knocks.filter((end) => end > at);
    if (this.knocks.length >= MAX_KNOCKS) return;
    const tone = knockTone(level, strength);
    this.knocks.push(at + tone.dur);
    this.sound(tone, at, 0);
  }

  /** 1 つの音を鳴らす。sustain は音量を保つ割合（0 = たたいた音のように、すぐ減っていく）。 */
  private sound(tone: Tone, at: number, sustain: number): void {
    const { ctx, bus } = this;
    if (ctx === null || bus === null) return;
    const amp = ctx.createGain();
    const attack = Math.min(ATTACK, tone.dur * 0.25);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(tone.gain, at + attack);
    if (sustain > 0) amp.gain.setValueAtTime(tone.gain, at + tone.dur * sustain);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + tone.dur);
    amp.connect(bus);

    const sweep = (f: AudioParam): void => {
      f.setValueAtTime(tone.freq, at);
      if (tone.sweepTo !== undefined) f.exponentialRampToValueAtTime(tone.sweepTo, at + tone.dur);
    };
    if (tone.type === 'noise') {
      if (this.noise === null) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.2;
      sweep(filter.frequency);
      src.connect(filter).connect(amp);
      src.start(at, Math.random() * 0.3);
      src.stop(at + tone.dur);
    } else {
      const osc = ctx.createOscillator();
      osc.type = tone.type;
      sweep(osc.frequency);
      osc.connect(amp);
      osc.start(at);
      osc.stop(at + tone.dur);
    }
  }
}

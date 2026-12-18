import { isTouchDevice } from './device';

export type SoundName =
  | 'eat'
  | 'berry'
  | 'drift'
  | 'chip'
  | 'bump'
  | 'gate'
  | 'charge'
  | 'crash'
  | 'miss'
  | 'stageClear'
  | 'start'
  | 'select'
  | 'clear'
  | 'jingle'
  | 'sad';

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

interface Tone {
  /** 発振器の周波数。noise のときはフィルターの中心周波数。 */
  freq: number;
  dur: number;
  type: OscillatorType | 'noise';
  gain: number;
  sweepTo?: number;
  /** 前の音との間を空ける秒数。 */
  gap?: number;
}

const TONES: Record<SoundName, Tone[]> = {
  // 巻きこむ（ぽこっ。大きいものほど低く）
  eat: [
    { freq: 420, dur: 0.05, type: 'triangle', gain: 0.3, sweepTo: 760 },
    { freq: 1100, dur: 0.04, type: 'noise', gain: 0.1 }
  ],
  // 木の実（きらっ）
  berry: [
    { freq: 1175, dur: 0.05, type: 'triangle', gain: 0.26 },
    { freq: 1568, dur: 0.09, type: 'triangle', gain: 0.26 }
  ],
  // 雪だまり（ぼふっ）
  drift: [
    { freq: 900, dur: 0.16, type: 'noise', gain: 0.2 },
    { freq: 260, dur: 0.12, type: 'triangle', gain: 0.2, sweepTo: 420 }
  ],
  // 欠ける（がしゃっ）
  chip: [
    { freq: 300, dur: 0.1, type: 'sawtooth', gain: 0.32, sweepTo: 110 },
    { freq: 2200, dur: 0.2, type: 'noise', gain: 0.22 }
  ],
  // はじかれる（ぼいん）
  bump: [{ freq: 200, dur: 0.18, type: 'triangle', gain: 0.36, sweepTo: 90 }],
  // 門を通りぬける
  gate: [
    { freq: 784, dur: 0.06, type: 'triangle', gain: 0.26 },
    { freq: 1175, dur: 0.1, type: 'triangle', gain: 0.26 }
  ],
  // とりでへ、つっこむ
  charge: [{ freq: 220, dur: 0.5, type: 'square', gain: 0.16, sweepTo: 660 }],
  // とりでがくずれる
  crash: [
    { freq: 150, dur: 0.3, type: 'sawtooth', gain: 0.42, sweepTo: 50 },
    { freq: 700, dur: 0.45, type: 'noise', gain: 0.34 },
    { freq: 1500, dur: 0.3, type: 'noise', gain: 0.2 }
  ],
  miss: [
    { freq: 520, dur: 0.12, type: 'sawtooth', gain: 0.38 },
    { freq: 300, dur: 0.5, type: 'sawtooth', gain: 0.38, sweepTo: 110 }
  ],
  stageClear: [
    { freq: 659, dur: 0.1, type: 'triangle', gain: 0.38 },
    { freq: 784, dur: 0.1, type: 'triangle', gain: 0.38 },
    { freq: 1047, dur: 0.1, type: 'triangle', gain: 0.38 },
    { freq: 1319, dur: 0.3, type: 'triangle', gain: 0.38 }
  ],
  start: [
    { freq: 523, dur: 0.08, type: 'square', gain: 0.3 },
    { freq: 784, dur: 0.14, type: 'square', gain: 0.3 }
  ],
  select: [{ freq: 988, dur: 0.05, type: 'triangle', gain: 0.35 }],
  clear: [
    { freq: 523, dur: 0.1, type: 'square', gain: 0.38 },
    { freq: 659, dur: 0.1, type: 'square', gain: 0.38 },
    { freq: 784, dur: 0.1, type: 'square', gain: 0.38 },
    { freq: 1047, dur: 0.3, type: 'square', gain: 0.38 }
  ],
  jingle: [
    { freq: 784, dur: 0.12, type: 'triangle', gain: 0.35 },
    { freq: 659, dur: 0.12, type: 'triangle', gain: 0.35 },
    { freq: 784, dur: 0.12, type: 'triangle', gain: 0.35 },
    { freq: 1047, dur: 0.28, type: 'triangle', gain: 0.35 }
  ],
  sad: [
    { freq: 392, dur: 0.2, type: 'triangle', gain: 0.35 },
    { freq: 349, dur: 0.2, type: 'triangle', gain: 0.35 },
    { freq: 294, dur: 0.45, type: 'triangle', gain: 0.35 }
  ]
};

/** 音声ファイルを持たず WebAudio の発振器（とノイズ）だけで効果音を鳴らす。 */
export class Audio {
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

  play(name: SoundName, pitch = 1): void {
    const ctx = this.ctx;
    const bus = this.bus;
    if (this.muted || this.platformMuted || ctx === null || bus === null || ctx.state !== 'running') return;

    let at = ctx.currentTime;
    for (const tone of TONES[name]) {
      at += tone.gap ?? 0;
      const amp = ctx.createGain();
      const attack = Math.min(ATTACK, tone.dur * 0.25);
      amp.gain.setValueAtTime(0.0001, at);
      amp.gain.exponentialRampToValueAtTime(tone.gain, at + attack);
      amp.gain.setValueAtTime(tone.gain, at + tone.dur * SUSTAIN);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + tone.dur);
      amp.connect(bus);

      if (tone.type === 'noise') {
        if (this.noise === null) continue;
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = tone.freq * pitch;
        filter.Q.value = 1.2;
        src.connect(filter).connect(amp);
        src.start(at, Math.random() * 0.3);
        src.stop(at + tone.dur);
      } else {
        const osc = ctx.createOscillator();
        osc.type = tone.type;
        osc.frequency.setValueAtTime(tone.freq * pitch, at);
        if (tone.sweepTo !== undefined) {
          osc.frequency.exponentialRampToValueAtTime(tone.sweepTo * pitch, at + tone.dur);
        }
        osc.connect(amp);
        osc.start(at);
        osc.stop(at + tone.dur);
      }
      at += tone.dur;
    }
  }
}

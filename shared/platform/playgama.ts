// Playgama Bridge v2。https://wiki.playgama.com/playgama/bridge-sdk/api （2026-12-18 確認）
// 決まり：言語と保存は Bridge だけを使う。区切りの全画面広告は必須（間隔は Bridge が管理する）。
import { BasePlatform, guard, warn, within } from './base';
import { watchVisibility } from './browser';
import type { Host, LevelEvent, Platform, PlatformOptions } from './types';

interface Bridge {
  initialize(): Promise<void>;
  readonly EVENT_NAME: Record<'AUDIO_STATE_CHANGED' | 'PAUSE_STATE_CHANGED' | 'INTERSTITIAL_STATE_CHANGED', string>;
  readonly platform: {
    readonly language: string;
    readonly isAudioEnabled: boolean;
    on(event: string, callback: (value: boolean) => void): void;
    sendMessage(name: string, options?: { level: number }): Promise<unknown> | void;
  };
  readonly storage: {
    get(keys: string[]): Promise<(string | number | null)[]>;
    set(keys: string[], values: string[]): Promise<void>;
  };
  readonly advertisement: {
    on(event: string, callback: (state: string) => void): void;
    showInterstitial(placement?: string): void;
  };
}

const SAVE_KEY = 'save_v1';
const INIT_WAIT = 8000;

class Playgama extends BasePlatform {
  override readonly id = 'playgama';
  /** 初期化が済むまでは null（済む前に API を呼んではいけない）。 */
  private bridge: Bridge | null = null;

  override async init(host: Host): Promise<void> {
    watchVisibility(host);
    const start = this.start(host).catch((e: unknown) => warn('Playgama Bridge を初期化できません', e));
    await within(INIT_WAIT, start);
  }

  private async start(host: Host): Promise<void> {
    const bridge = (window as unknown as { bridge?: Bridge }).bridge;
    if (bridge === undefined) throw new Error('Bridge が読み込まれていません');
    await bridge.initialize();
    this.bridge = bridge;
    guard('audio', () => {
      host.setPlatformMuted(!bridge.platform.isAudioEnabled);
      bridge.platform.on(bridge.EVENT_NAME.AUDIO_STATE_CHANGED, (on) => host.setPlatformMuted(!on));
    });
    guard('pause', () => {
      bridge.platform.on(bridge.EVENT_NAME.PAUSE_STATE_CHANGED, (paused) => (paused ? host.suspend('sdk') : host.resume('sdk')));
    });
    guard('interstitial', () => {
      bridge.advertisement.on(bridge.EVENT_NAME.INTERSTITIAL_STATE_CHANGED, (state) => {
        if (state === 'opened') host.suspend('ad');
        else if (state === 'closed' || state === 'failed') host.resume('ad');
      });
    });
  }

  override async language(): Promise<string | null> {
    return this.bridge?.platform.language ?? null;
  }
  override gameReady(): void {
    guard('game_ready', () => this.bridge?.platform.sendMessage('game_ready'));
  }
  override level(event: LevelEvent, level: number): void {
    guard(`level_${event}`, () => this.bridge?.platform.sendMessage(`level_${event}`, { level }));
  }
  override async loadData(): Promise<string | null> {
    if (this.bridge === null) throw new Error('Bridge を使えません');
    const value = (await this.bridge.storage.get([SAVE_KEY]))[0];
    return value == null ? null : String(value);
  }
  override async saveData(data: string): Promise<void> {
    if (this.bridge === null) throw new Error('Bridge を使えません');
    await this.bridge.storage.set([SAVE_KEY], [data]);
  }
  override adBreak(placement: string): void {
    guard('interstitial', () => this.bridge?.advertisement.showInterstitial(placement));
  }
}

export const createPlatform = (options: PlatformOptions): Platform => new Playgama(options);

// YouTube Playables SDK v1。https://developers.google.com/youtube/gaming/playables/reference/sdk （2026-12-18 確認）
// 決まり：保存・一時停止・言語・消音は SDK だけを使う（ブラウザの保存領域や表示状態の API は使わない）。
import { BasePlatform, guard, warn, within } from './base';
import type { Host, Platform, PlatformOptions } from './types';

interface YtGame {
  readonly IN_PLAYABLES_ENV: boolean;
  readonly game: {
    firstFrameReady(): void;
    gameReady(): void;
    loadData(): Promise<string>;
    saveData(data: string): Promise<void>;
  };
  readonly system: {
    getLanguage(): Promise<string>;
    isAudioEnabled(): boolean;
    onAudioEnabledChange(callback: (enabled: boolean) => void): () => void;
    onPause(callback: () => void): () => void;
    onResume(callback: () => void): () => void;
  };
  readonly engagement: { sendScore(score: { value: number }): Promise<void> };
}

class YouTubePlayables extends BasePlatform {
  override readonly id = 'youtube';
  override readonly muteControl = false;
  override readonly escapeKey = true;
  /** YouTube の外（手元での確認）では null。 */
  private yt: YtGame | null = null;

  override async init(host: Host): Promise<void> {
    const yt = (window as unknown as { ytgame?: YtGame }).ytgame;
    if (yt?.IN_PLAYABLES_ENV !== true) {
      warn('YouTube の外なので、SDK を使わずに動かします');
      return;
    }
    this.yt = yt;
    guard('audio', () => {
      host.setPlatformMuted(!yt.system.isAudioEnabled());
      yt.system.onAudioEnabledChange((enabled) => host.setPlatformMuted(!enabled));
    });
    guard('pause', () => {
      yt.system.onPause(() => host.suspend('sdk'));
      yt.system.onResume(() => host.resume('sdk'));
    });
  }

  override async language(): Promise<string | null> {
    if (this.yt === null) return null;
    return within(3000, this.yt.system.getLanguage()).catch((e: unknown) => {
      warn('getLanguage', e);
      return null;
    });
  }
  override firstFrameReady(): void {
    guard('firstFrameReady', () => this.yt?.game.firstFrameReady());
  }
  override gameReady(): void {
    guard('gameReady', () => this.yt?.game.gameReady());
  }
  override async loadData(): Promise<string | null> {
    return this.yt === null ? null : this.yt.game.loadData();
  }
  override async saveData(data: string): Promise<void> {
    if (this.yt === null) throw new Error('YouTube の外では保存しません');
    await this.yt.game.saveData(data);
  }
  override sendScore(score: number): void {
    guard('sendScore', () => this.yt?.engagement.sendScore({ value: score }));
  }
}

export const createPlatform = (options: PlatformOptions): Platform => new YouTubePlayables(options);

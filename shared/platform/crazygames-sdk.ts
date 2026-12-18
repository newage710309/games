// CrazyGames HTML5 SDK v3。https://docs.crazygames.com/sdk/intro/ （2026-12-18 確認）
// 広告は Basic Launch では禁止なので呼ばない。保存は SDK なし版と同じ localStorage。
import { guard, warn, within } from './base';
import { CrazyGamesBasic } from './crazygames-basic';
import type { Host, Platform, PlatformOptions } from './types';

interface Settings {
  muteAudio?: boolean;
}
interface CrazySdk {
  init(): Promise<void>;
  readonly environment: 'uninitialized' | 'local' | 'crazygames' | 'disabled';
  readonly game: {
    readonly settings?: Settings;
    gameplayStart(): void;
    gameplayStop(): void;
    addSettingsChangeListener(listener: (s: Settings) => void): void;
  };
}

/** CrazyGames 以外のドメインでは init() が 7 秒待つので、その前に遊べるようにする。 */
const INIT_WAIT = 3000;

class CrazyGamesSdk extends CrazyGamesBasic {
  override readonly id = 'crazygames-sdk';
  /** 初期化が済んで、使える環境のときだけ入る。 */
  private sdk: CrazySdk | null = null;
  private playing = false;

  override async init(host: Host): Promise<void> {
    await super.init(host);
    const start = this.start(host).catch((e: unknown) => warn('CrazyGames SDK を初期化できません', e));
    await within(INIT_WAIT, start);
  }

  private async start(host: Host): Promise<void> {
    const sdk = (window as unknown as { CrazyGames?: { SDK?: CrazySdk } }).CrazyGames?.SDK;
    if (sdk === undefined) throw new Error('SDK が読み込まれていません');
    await sdk.init();
    if (sdk.environment !== 'local' && sdk.environment !== 'crazygames') {
      throw new Error(`この環境では使えません（${sdk.environment}）`);
    }
    this.sdk = sdk;
    const applyMute = (s: Settings | undefined): void => host.setPlatformMuted(s?.muteAudio === true);
    guard('muteAudio', () => {
      applyMute(sdk.game.settings);
      sdk.game.addSettingsChangeListener(applyMute);
    });
    // 初期化が遅れて、もう遊び始めていた場合
    if (this.playing) guard('gameplayStart', () => sdk.game.gameplayStart());
  }

  override gameplayStart(): void {
    this.playing = true;
    guard('gameplayStart', () => this.sdk?.game.gameplayStart());
  }
  override gameplayStop(): void {
    this.playing = false;
    guard('gameplayStop', () => this.sdk?.game.gameplayStop());
  }
}

export const createPlatform = (options: PlatformOptions): Platform => new CrazyGamesSdk(options);

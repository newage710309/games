import { BrowserPlatform } from './browser';
import type { Platform, PlatformOptions } from './types';

/** CrazyGames の SDK なし版（Basic Launch 用）。 */
export class CrazyGamesBasic extends BrowserPlatform {
  override readonly id: Platform['id'] = 'crazygames-basic';
  // SDK あり版と入れ替えても記録が残るように、キーは共通にする
  protected override readonly saveKey = `${this.options.gameId}.crazygames.save.v1`;
  protected override readonly langKey = `${this.options.gameId}.crazygames.lang.v1`;
}

export const createPlatform = (options: PlatformOptions): Platform => new CrazyGamesBasic(options);

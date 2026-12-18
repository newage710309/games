import { BrowserPlatform } from './browser';
import type { Platform, PlatformOptions } from './types';

class Website extends BrowserPlatform {
  override readonly id = 'website';
  override readonly portal = false;
  override readonly defaultLang = 'ja';
  override readonly escapeKey = true;
  protected override readonly saveKey = this.options.websiteSaveKey;
  protected override readonly langKey = `${this.options.gameId}.website.lang.v1`;
}

export const createPlatform = (options: PlatformOptions): Platform => new Website(options);

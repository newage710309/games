import { BasePlatform, warn } from './base';
import type { Host } from './types';

/** タブが隠れたら止める。SDK が止めてくれない配信先だけで使う（YouTube では使用禁止）。 */
export function watchVisibility(host: Host): void {
  const sync = (): void => (document.hidden ? host.suspend('hidden') : host.resume('hidden'));
  document.addEventListener('visibilitychange', sync);
  if (document.hidden) sync();
}

/** localStorage に保存し、言語の選択も覚える配信先（自社サイトと CrazyGames）。 */
export abstract class BrowserPlatform extends BasePlatform {
  override readonly languageSwitch: boolean = true;
  protected abstract readonly saveKey: string;
  protected abstract readonly langKey: string;

  override async init(host: Host): Promise<void> {
    watchVisibility(host);
  }
  override async language(): Promise<string | null> {
    try {
      return localStorage.getItem(this.langKey);
    } catch {
      return null; // プライベートウィンドウなど
    }
  }
  override saveLanguage(lang: string): void {
    try {
      localStorage.setItem(this.langKey, lang);
    } catch (e) {
      warn('言語を保存できません', e);
    }
  }
  override async loadData(): Promise<string | null> {
    return localStorage.getItem(this.saveKey);
  }
  override async saveData(data: string): Promise<void> {
    localStorage.setItem(this.saveKey, data);
  }
}

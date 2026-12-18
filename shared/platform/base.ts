import type { Host, LevelEvent, Platform, PlatformOptions } from './types';

/** 何もしない既定の動き。配信先ごとに必要なところだけ上書きする。 */
export abstract class BasePlatform implements Platform {
  abstract readonly id: Platform['id'];
  readonly portal: boolean = true;
  readonly defaultLang: string = 'en';
  readonly languageSwitch: boolean = false;
  readonly muteControl: boolean = true;
  readonly escapeKey: boolean = false;

  constructor(protected readonly options: PlatformOptions) {}

  async init(_host: Host): Promise<void> {}
  async language(): Promise<string | null> {
    return null;
  }
  saveLanguage(_lang: string): void {}
  firstFrameReady(): void {}
  gameReady(): void {}
  gameplayStart(): void {}
  gameplayStop(): void {}
  level(_event: LevelEvent, _level: number): void {}
  abstract loadData(): Promise<string | null>;
  abstract saveData(data: string): Promise<void>;
  sendScore(_score: number): void {}
  adBreak(_placement: string): void {}
}

export const warn = (what: string, error?: unknown): void => console.warn(`[platform] ${what}`, error ?? '');

/** SDK の呼び出しが失敗しても、ゲームは続ける。 */
export function guard(what: string, run: () => unknown): void {
  try {
    const r = run();
    if (r instanceof Promise) r.catch((e: unknown) => warn(what, e));
  } catch (e) {
    warn(what, e);
  }
}

/** ms 待っても終わらなければ null。中身の処理は続いたまま。 */
export function within<T>(ms: number, work: Promise<T>): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(null), ms);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

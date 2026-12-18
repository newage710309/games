// 翻訳の共通部品。辞書は作品ごとの src/i18n/<言語>.json。
// キーと {変数} の食いちがいは、ビルドのときに shared/tools/vite.mjs が調べる。

export interface I18n<K extends string> {
  t(key: K, vars?: Record<string, string | number>): string;
  readonly lang: string;
  /** 'en-US' のような形も受けつける。辞書になければ fallback の言語。 */
  setLang(lang: string | null, fallback: string): void;
}

export function createI18n<K extends string>(dictionaries: Record<string, Record<K, string>>, first: string): I18n<K> {
  let lang = first;
  const find = (tag: string | null): string | undefined => {
    const base = tag?.toLowerCase().split(/[-_]/)[0];
    return base !== undefined && Object.keys(dictionaries).includes(base) ? base : undefined;
  };
  return {
    t: (key, vars) => dictionaries[lang]![key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars?.[name] ?? `{${name}}`)),
    get lang() {
      return lang;
    },
    setLang(tag, fallback) {
      lang = find(tag) ?? find(fallback) ?? first;
    }
  };
}

/** HTML 側の文字（data-t のついた要素・ページ名・キャンバスの読み上げ用の名前）を今の言語にする。 */
export function translateDocument<K extends string>(i18n: I18n<K>, title: K, canvas: HTMLCanvasElement, label: K): void {
  document.documentElement.lang = i18n.lang;
  document.title = i18n.t(title);
  canvas.setAttribute('aria-label', i18n.t(label));
  document.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => {
    el.textContent = i18n.t(el.dataset['t'] as K);
  });
}

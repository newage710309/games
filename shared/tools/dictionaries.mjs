import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const vars = (s) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort().join(',');

/** ja を基準に、ほかの言語のキーと {変数} の食いちがいを並べる。 */
export function compareDictionaries(dicts) {
  const errors = [];
  const { ja, ...others } = dicts;
  for (const [lang, dict] of Object.entries(others)) {
    for (const key of new Set([...Object.keys(ja), ...Object.keys(dict)])) {
      if (!Object.hasOwn(dict, key)) errors.push(`${lang}: "${key}" がありません`);
      else if (!Object.hasOwn(ja, key)) errors.push(`${lang}: "${key}" は ja にありません`);
      else if (vars(ja[key]) !== vars(dict[key])) errors.push(`${lang}: "${key}" の変数が違います（ja: ${vars(ja[key])} / ${lang}: ${vars(dict[key])}）`);
    }
  }
  return errors;
}

export function loadDictionaries(gameDir) {
  const dir = join(gameDir, 'src/i18n');
  const dicts = Object.fromEntries(
    readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => [f.slice(0, -5), JSON.parse(readFileSync(join(dir, f), 'utf8'))])
  );
  const errors = compareDictionaries(dicts);
  if (errors.length > 0) throw new Error(`辞書の食いちがい：\n  ${errors.join('\n  ')}`);
  return dicts;
}

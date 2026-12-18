import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export function readTree(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name))
    .map((path) => ({ name: relative(dir, path).replaceAll('\\', '/'), data: readFileSync(path) }))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** 自社サイトの部品（ナビ・解析・宣伝）。配信先には入れない。 */
const WEBSITE_ONLY = ['rapid-apps.co.jp', 'cloudflareinsights', 'href="../', 'og:'];

/** 配信先の ZIP に入れる前の検査。問題の一覧を返す。 */
export function verifyPortal(files, target) {
  const errors = [];
  const { limits } = target;
  const total = files.reduce((n, f) => n + f.data.length, 0);
  const names = new Set(files.map((f) => f.name));
  if (!names.has('index.html')) errors.push('直下に index.html がありません');
  if (files.length > limits.files) errors.push(`ファイルが ${files.length} 個あります（上限 ${limits.files}）`);
  if (total > limits.total) errors.push(`合計 ${total} バイトです（上限 ${limits.total}）`);
  for (const { name, data } of files) {
    if (!/^[\w./-]+$/.test(name)) errors.push(`${name}: 使えない文字が入ったファイル名です`);
    if (/\.map$|\.ts$|(^|\/)\./.test(name)) errors.push(`${name}: 開発用のファイルです`);
    if (data.length > limits.file) errors.push(`${name}: ${data.length} バイトです（上限 ${limits.file}）`);
    if (!/\.(html|js|css|json|svg)$/.test(name)) continue;
    const s = data.toString('utf8');
    for (const word of [...WEBSITE_ONLY, ...target.forbid]) if (s.includes(word)) errors.push(`${name}: "${word}" が残っています`);
    for (const [, host] of s.matchAll(/(?:https?|wss?):\/\/([\w.-]+)/g)) {
      if (!target.hosts.includes(host) && host !== 'www.w3.org') errors.push(`${name}: 外部の ${host} を参照しています`);
    }
    if (!name.endsWith('.html')) continue;
    if (/%t:|@website/.test(s)) errors.push(`${name}: 置きかえ残しがあります`);
    const refs = [...s.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs.filter((r) => !/^(https?:|data:)/.test(r))) {
      if (!ref.startsWith('./')) errors.push(`${name}: ${ref} が相対パスではありません`);
      else if (!names.has(ref.slice(2))) errors.push(`${name}: ${ref} がありません（大文字小文字も確認）`);
    }
    if (target.sdk && refs[0] !== target.sdk) errors.push(`${name}: SDK が最初に読まれていません`);
  }
  return errors;
}

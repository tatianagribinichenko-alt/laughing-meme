/**
 * Склеивает каждую Edge Function с общими модулями из _shared/ в ОДИН файл
 * (supabase/functions-dashboard/<name>.ts) — для вставки через браузерный
 * редактор Supabase (Edge Functions → Deploy a new function → Via Editor).
 * Исходники для разработки остаются в supabase/functions/.
 * Запуск: node supabase/scripts/bundle-functions.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const fnDir = path.join(root, 'functions');
const outDir = path.join(root, 'functions-dashboard');
fs.mkdirSync(outDir, { recursive: true });

const SHARED_IMPORT = /^import[^;]*?from '\.\.\/_shared\/([\w-]+)\.ts';\n/gm;
const EXTERNAL_IMPORT = /^import[^;]*?from '(?:npm|jsr|https?):[^']+';\n/gm;

for (const name of fs.readdirSync(fnDir)) {
  const entry = path.join(fnDir, name, 'index.ts');
  if (name.startsWith('_') || !fs.existsSync(entry)) continue;

  let body = fs.readFileSync(entry, 'utf8');
  const used = [...body.matchAll(SHARED_IMPORT)].map((m) => m[1]);
  body = body.replace(SHARED_IMPORT, '');

  const externals = new Set();
  const sharedCode = used.map((mod) => {
    let src = fs.readFileSync(path.join(fnDir, '_shared', `${mod}.ts`), 'utf8');
    src = src.replace(EXTERNAL_IMPORT, (line) => (externals.add(line), ''));
    return `// ═══════════ _shared/${mod}.ts ═══════════\n${src.trim()}\n`;
  });
  body = body.replace(EXTERNAL_IMPORT, (line) => (externals.add(line), ''));

  const out = [
    `// ${name} — СОБРАНО АВТОМАТИЧЕСКИ (supabase/scripts/bundle-functions.mjs), не редактировать вручную.`,
    `// Исходник: supabase/functions/${name}/index.ts + _shared/${used.join(', _shared/')}`,
    ...externals,
    '',
    ...sharedCode,
    `// ═══════════ ${name}/index.ts ═══════════`,
    body.trim(),
    '',
  ].join('\n');
  fs.writeFileSync(path.join(outDir, `${name}.ts`), out);
  console.log(`${name}.ts ← ${used.length} общих модулей, ${out.split('\n').length} строк`);
}

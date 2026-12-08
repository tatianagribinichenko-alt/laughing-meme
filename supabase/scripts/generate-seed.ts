/**
 * Генерирует supabase/seed.sql из базы продуктов демо-режима (mobile/src/lib/demo.ts),
 * чтобы демо и настоящая база не расходились.
 * Запуск (из папки mobile): npx tsx ../supabase/scripts/generate-seed.ts
 */
import { writeFileSync } from 'node:fs';
import { demoFoods } from '../../mobile/src/lib/demo';

const q = (s: string) => `'${s.replace(/'/g, "''")}'`; // экранирование кавычек для SQL

const lines = [
  '-- seed.sql — стартовая база продуктов (сгенерировано scripts/generate-seed.ts, не редактировать вручную)',
  '-- КБЖУ на 100 г. Повторный запуск безопасен: дубликаты по названию пропускаются.',
  '',
];
for (const f of demoFoods) {
  lines.push(
    `with f as (\n  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)\n` +
      `  select ${q(f.name)}, ${f.kcal}, ${f.protein}, ${f.fat}, ${f.carbs}, ${f.is_dish}, 'system', true\n` +
      `  where not exists (select 1 from foods where name = ${q(f.name)} and owner_id is null)\n  returning id\n)` +
      (f.servings?.length
        ? `\ninsert into food_servings (food_id, label, grams)\nselect id, s.label, s.grams from f, (values ${f.servings
            .map((s) => `(${q(s.label)}, ${s.grams})`)
            .join(', ')}) as s(label, grams);`
        : '\nselect 1 from f;'),
    '',
  );
}
writeFileSync(new URL('../seed.sql', import.meta.url), lines.join('\n'));
console.log(`seed.sql: ${demoFoods.length} продуктов`);

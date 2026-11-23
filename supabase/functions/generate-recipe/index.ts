/**
 * POST /functions/v1/generate-recipe
 * body: { kcal, protein?, fat?, carbs?, meal?, ingredientsAtHome?, maxMinutes?, count? }
 *
 * Генерирует 1–3 рецепта под КБЖУ с учётом аллергий и предпочтений из профиля.
 * После генерации ПЕРЕПРОВЕРЯЕМ математику на сервере: модели плохо
 * складывают числа, поэтому per_serving пересчитываем из ингредиентов сами.
 */
import { chatJson } from '../_shared/openai.ts';
import { RECIPE_SCHEMA, RECIPE_SYSTEM_PROMPT } from '../_shared/prompts.ts';
import { consumeQuota, corsHeaders, getCtx, json, profileSummary } from '../_shared/context.ts';

interface Ingredient { name: string; grams: number; kcal: number; protein: number; fat: number; carbs: number }
interface Recipe {
  title: string; description: string; servings: number; prep_minutes: number;
  ingredients: Ingredient[]; steps: string[];
  per_serving: { kcal: number; protein: number; fat: number; carbs: number };
  tags: string[];
}

const MEAL_RU = { breakfast: 'завтрак', lunch: 'обед', dinner: 'ужин', snack: 'перекус' } as const;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const ctx = await getCtx(req);
  if (ctx instanceof Response) return ctx;

  const b = await req.json();
  const kcal = Number(b.kcal);
  if (!kcal || kcal < 100 || kcal > 2000) return json({ error: 'kcal 100–2000' }, 400);
  if (!(await consumeQuota(ctx, 'recipe'))) return json({ error: 'quota_exceeded', feature: 'recipe' }, 429);

  const count = Math.min(Math.max(Number(b.count) || 2, 1), 3);
  const userPrompt = [
    `Сгенерируй ${count} разных рецепта(ов)${b.meal ? ` на ${MEAL_RU[b.meal as keyof typeof MEAL_RU]}` : ''}.`,
    `Цель на 1 порцию: ${kcal} ккал` +
      (b.protein ? `, белок ${b.protein} г` : '') +
      (b.fat ? `, жиры ${b.fat} г` : '') +
      (b.carbs ? `, углеводы ${b.carbs} г` : '') + '.',
    b.maxMinutes ? `Время готовки — не более ${b.maxMinutes} минут.` : '',
    b.ingredientsAtHome?.length ? `Есть дома: ${b.ingredientsAtHome.join(', ')}.` : '',
    '',
    'Данные пользователя:',
    profileSummary(ctx.profile),
  ].filter(Boolean).join('\n');

  try {
    const { recipes } = await chatJson<{ recipes: Recipe[] }>({
      temperature: 0.8, // разнообразие рецептов
      max_tokens: 2500,
      messages: [
        { role: 'system', content: RECIPE_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      jsonSchema: { name: 'recipes', schema: RECIPE_SCHEMA },
    });

    // Серверная проверка: пересчёт per_serving + фильтр аллергенов
    const allergies: string[] = (ctx.profile.allergies ?? []).map((a: string) => a.toLowerCase());
    const safe = recipes
      .map((r) => {
        const s = Math.max(r.servings, 1);
        const sum = (k: keyof Ingredient) => r.ingredients.reduce((acc, i) => acc + Number(i[k]), 0);
        r.per_serving = {
          kcal: Math.round(sum('kcal') / s),
          protein: Math.round((sum('protein') / s) * 10) / 10,
          fat: Math.round((sum('fat') / s) * 10) / 10,
          carbs: Math.round((sum('carbs') / s) * 10) / 10,
        };
        return r;
      })
      .filter((r) => !r.ingredients.some((i) => allergies.some((a) => i.name.toLowerCase().includes(a))));

    return json({ recipes: safe });
  } catch (e) {
    console.error(e);
    return json({ error: 'ai_failed' }, 502);
  }
});

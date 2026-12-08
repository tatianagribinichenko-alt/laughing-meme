/**
 * POST /functions/v1/analyze-food-photo
 * body: { storagePath: string, hint?: string }
 *
 * 1. Проверка лимита (free: 3 фото/день).
 * 2. Подписанная ссылка на фото из Storage (живёт 2 минуты — ИИ или наша функция успевает скачать).
 * 3. GPT-4o vision + Structured Outputs → строго типизированный JSON.
 * 4. Сохраняем результат в food_photos (для истории и улучшения промпта).
 * Запись в дневник НЕ делаем — пользователь сначала подтверждает граммы.
 */
import { chatJson } from '../_shared/openai.ts';
import { PHOTO_SCHEMA, PHOTO_SYSTEM_PROMPT } from '../_shared/prompts.ts';
import { consumeQuota, corsHeaders, getCtx, json } from '../_shared/context.ts';

interface PhotoResult {
  is_food: boolean;
  dish_name: string;
  items: { name: string; grams: number; kcal: number; protein: number; fat: number; carbs: number; confidence: number }[];
  notes: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const ctx = await getCtx(req);
  if (ctx instanceof Response) return ctx;

  const { storagePath, hint } = await req.json();
  // Защита: путь должен быть в папке пользователя
  if (typeof storagePath !== 'string' || !storagePath.startsWith(`${ctx.userId}/`)) {
    return json({ error: 'bad_path' }, 400);
  }

  if (!(await consumeQuota(ctx, 'photo'))) return json({ error: 'quota_exceeded', feature: 'photo' }, 429);

  const { data: signed, error: sErr } = await ctx.supabase.storage
    .from('food-photos')
    .createSignedUrl(storagePath, 120);
  if (sErr) return json({ error: sErr.message }, 400);

  const { data: photoRow } = await ctx.supabase
    .from('food_photos')
    .insert({ user_id: ctx.userId, storage_path: storagePath })
    .select('id')
    .single();

  try {
    const result = await chatJson<PhotoResult>({
      temperature: 0.2, // оценка, а не творчество
      max_tokens: 1200,
      messages: [
        { role: 'system', content: PHOTO_SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: hint
                ? `Комментарий пользователя: «${String(hint).slice(0, 300)}». Учти его при оценке.`
                : 'Определи блюдо, компоненты, вес и КБЖУ.',
            },
            { type: 'image_url', image_url: { url: signed.signedUrl, detail: 'high' } },
          ],
        },
      ],
      jsonSchema: { name: 'food_analysis', schema: PHOTO_SCHEMA },
    });

    // Санитизация: модель иногда даёт противоречивые числа — пересчитываем
    // калории из БЖУ, если расхождение > 20%
    for (const it of result.items) {
      const fromMacros = it.protein * 4 + it.fat * 9 + it.carbs * 4;
      if (it.kcal > 0 && Math.abs(fromMacros - it.kcal) / it.kcal > 0.2) it.kcal = Math.round(fromMacros);
    }

    await ctx.supabase.from('food_photos').update({ ai_result: result, status: 'done' }).eq('id', photoRow?.id);
    return json({ photo_id: photoRow?.id, ...result });
  } catch (e) {
    await ctx.supabase.from('food_photos').update({ status: 'failed' }).eq('id', photoRow?.id);
    console.error(e);
    return json({ error: 'ai_failed' }, 502);
  }
});

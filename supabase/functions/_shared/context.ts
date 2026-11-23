/**
 * Общее для всех Edge Functions: CORS, авторизация, профиль, лимиты freemium.
 */
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Лимиты в день для бесплатного тарифа. Pro — без лимита (честный fair-use). */
export const FREE_LIMITS: Record<string, number> = {
  photo: 3,
  chat: 10,
  recipe: 2,
  workout: 1,
  insights: 1,
};
const PRO_FAIR_USE = 200;

export interface Ctx {
  supabase: SupabaseClient; // клиент С ПРАВАМИ ПОЛЬЗОВАТЕЛЯ (RLS работает)
  userId: string;
  profile: Record<string, any>;
}

/**
 * Создаёт клиент от имени пользователя (по его JWT из заголовка),
 * поэтому функция физически не может прочитать чужие данные.
 */
export async function getCtx(req: Request): Promise<Ctx | Response> {
  const auth = req.headers.get('Authorization');
  if (!auth) return json({ error: 'unauthorized' }, 401);

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return json({ error: 'unauthorized' }, 401);

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
  return { supabase, userId: data.user.id, profile: profile ?? {} };
}

/** true — можно; false — лимит исчерпан (вернуть 429 → paywall в приложении) */
export async function consumeQuota(ctx: Ctx, feature: keyof typeof FREE_LIMITS): Promise<boolean> {
  const isPro = ctx.profile.plan === 'pro' &&
    (!ctx.profile.plan_expires_at || new Date(ctx.profile.plan_expires_at) > new Date());
  const limit = isPro ? PRO_FAIR_USE : FREE_LIMITS[feature];
  const { data, error } = await ctx.supabase.rpc('consume_ai_quota', { p_feature: feature, p_limit: limit });
  if (error) throw error;
  return data === true;
}

/** Краткое описание пользователя для системного промпта */
export function profileSummary(p: Record<string, any>): string {
  const age = p.birth_date
    ? Math.floor((Date.now() - Date.parse(p.birth_date)) / (365.25 * 86_400_000))
    : '?';
  const goal = { lose: 'похудение', maintain: 'поддержание веса', gain: 'набор массы' }[p.goal as string] ?? '?';
  return [
    `Пол: ${p.sex === 'male' ? 'мужской' : p.sex === 'female' ? 'женский' : '?'}, возраст: ${age}`,
    `Рост: ${p.height_cm ?? '?'} см, вес на старте: ${p.start_weight_kg ?? '?'} кг, цель: ${p.target_weight_kg ?? '?'} кг (${goal})`,
    `Аллергии: ${p.allergies?.join(', ') || 'нет'}`,
    `Предпочтения: ${p.diet_prefs?.join(', ') || 'нет'}; не любит: ${p.disliked_foods?.join(', ') || '—'}`,
  ].join('\n');
}

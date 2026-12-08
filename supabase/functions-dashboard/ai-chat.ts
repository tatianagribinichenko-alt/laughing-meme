// ai-chat — СОБРАНО АВТОМАТИЧЕСКИ (supabase/scripts/bundle-functions.mjs), не редактировать вручную.
// Исходник: supabase/functions/ai-chat/index.ts + _shared/openai, _shared/prompts, _shared/context
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';


// ═══════════ _shared/openai.ts ═══════════
/**
 * Минимальный клиент Chat Completions через fetch (без SDK —
 * меньше холодный старт Edge Function).
 *
 * Два провайдера с ОДИНАКОВЫМ форматом запросов:
 *  • Gemini (бесплатный лимит) — через OpenAI-совместимый адрес Google;
 *    включается, если в Supabase есть секрет GEMINI_API_KEY;
 *  • OpenAI — секрет OPENAI_API_KEY.
 * Модель можно переопределить секретом AI_MODEL.
 */

const GEMINI_KEY = Deno.env.get('GEMINI_API_KEY');
export const PROVIDER: 'gemini' | 'openai' =
  (Deno.env.get('AI_PROVIDER') as 'gemini' | 'openai' | undefined) ?? (GEMINI_KEY ? 'gemini' : 'openai');

const CONFIG = {
  gemini: {
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    key: GEMINI_KEY,
    model: 'gemini-flash-latest', // псевдоним «последняя Flash-модель» — не устаревает при смене версий
  },
  openai: {
    url: 'https://api.openai.com/v1/chat/completions',
    key: Deno.env.get('OPENAI_API_KEY'),
    model: 'gpt-4o',
  },
}[PROVIDER];

export const MODEL = Deno.env.get('AI_MODEL') ?? Deno.env.get('OPENAI_MODEL') ?? CONFIG.model;
export const MODEL_MINI = Deno.env.get('AI_MODEL_MINI') ?? Deno.env.get('OPENAI_MODEL_MINI') ??
  (PROVIDER === 'gemini' ? MODEL : 'gpt-4o-mini');

export type ChatMessage =
  | { role: 'system' | 'user'; content: string | ContentPart[] }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

export type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string; detail?: 'low' | 'high' | 'auto' } };

export interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export interface ToolDef {
  type: 'function';
  function: { name: string; description: string; parameters: Record<string, unknown>; strict?: boolean };
}

interface ChatOptions {
  model?: string;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
  tools?: ToolDef[];
  /** Structured Outputs: ответ гарантированно соответствует JSON-схеме */
  jsonSchema?: { name: string; schema: Record<string, unknown> };
}

export async function chat(opts: ChatOptions) {
  if (!CONFIG.key) throw new Error(`Нет ключа ИИ: добавь секрет ${PROVIDER === 'gemini' ? 'GEMINI_API_KEY' : 'OPENAI_API_KEY'}`);
  const isGemini = PROVIDER === 'gemini';

  const body: Record<string, unknown> = {
    model: opts.model ?? MODEL,
    messages: isGemini ? await inlineImages(opts.messages) : opts.messages,
    temperature: opts.temperature ?? 0.4,
    // У Gemini Flash часть лимита уходит на «размышления» — даём запас
    max_tokens: (opts.max_tokens ?? 1500) * (isGemini ? 3 : 1),
  };
  if (isGemini) body.reasoning_effort = 'low'; // быстрее и дешевле для простых задач
  if (opts.tools) body.tools = isGemini ? stripUnsupported(opts.tools) : opts.tools;
  if (opts.jsonSchema) {
    body.response_format = {
      type: 'json_schema',
      json_schema: {
        name: opts.jsonSchema.name,
        strict: true,
        schema: isGemini ? stripUnsupported(opts.jsonSchema.schema) : opts.jsonSchema.schema,
      },
    };
  }

  // Повтор при 429/5xx: до 3 попыток с экспоненциальной паузой
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(CONFIG.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${CONFIG.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
    if (res.ok) {
      const json = await res.json();
      return json.choices[0].message as { content: string | null; tool_calls?: ToolCall[]; refusal?: string };
    }
    if (res.status !== 429 && res.status < 500) {
      throw new Error(`${PROVIDER} ${res.status}: ${await res.text()}`);
    }
    await new Promise((r) => setTimeout(r, 800 * 2 ** attempt));
  }
  throw new Error(`${PROVIDER} unavailable`);
}

/**
 * Gemini принимает картинки только внутри запроса (data:image/...;base64),
 * а не по ссылке — скачиваем фото из Storage и встраиваем.
 */
async function inlineImages(messages: ChatMessage[]): Promise<ChatMessage[]> {
  return await Promise.all(messages.map(async (m) => {
    if (m.role !== 'user' || typeof m.content === 'string') return m;
    const content = await Promise.all(m.content.map(async (part) => {
      if (part.type !== 'image_url' || part.image_url.url.startsWith('data:')) return part;
      const res = await fetch(part.image_url.url, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`image download ${res.status}`);
      const type = res.headers.get('content-type') ?? 'image/jpeg';
      const b64 = toBase64(new Uint8Array(await res.arrayBuffer()));
      return { type: 'image_url' as const, image_url: { url: `data:${type};base64,${b64}` } };
    }));
    return { ...m, content };
  }));
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Убирает из JSON-схем поля, которые Gemini может не принять (additionalProperties и т.п.) */
function stripUnsupported<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripUnsupported) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === 'additionalProperties' || k === 'strict') continue;
      out[k] = stripUnsupported(v);
    }
    return out as T;
  }
  return value;
}

/** Хелпер: запрос со схемой → сразу распарсенный объект */
export async function chatJson<T>(opts: ChatOptions & { jsonSchema: NonNullable<ChatOptions['jsonSchema']> }): Promise<T> {
  const msg = await chat(opts);
  if (msg.refusal) throw new Error(`refusal: ${msg.refusal}`);
  // Страховка: некоторые модели заворачивают JSON в ```json … ```
  const raw = (msg.content ?? '{}').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(raw) as T;
}

// ═══════════ _shared/prompts.ts ═══════════
/**
 * prompts.ts — все промпты в одном месте.
 * Держим их отдельно от логики: проще улучшать, версионировать и A/B-тестировать.
 */

// ═══════════════════ 1. РАСПОЗНАВАНИЕ ЕДЫ ПО ФОТО ═══════════════════

export const PHOTO_SYSTEM_PROMPT = `Ты — нутрициолог-эксперт по визуальной оценке порций.
Задача: по фото определить каждый продукт/компонент блюда, оценить его вес в граммах и КБЖУ.

Правила оценки веса:
- Используй объекты-ориентиры: стандартная тарелка ≈ 24–26 см, вилка ≈ 19 см, ладонь, стакан 250 мл, ломтик хлеба ≈ 30 г.
- Раздели блюдо на компоненты (гарнир, белок, соус, овощи, масло). Не забывай «скрытые» калории: масло для жарки, заправки, соусы, сахар в напитках.
- Учитывай способ приготовления: жареное калорийнее варёного; вес круп указывай в ГОТОВОМ виде.
- Если продукт частично съеден — оценивай то, что видно.
- Используй справочные значения КБЖУ на 100 г (USDA / таблицы Скурихина) и пересчитывай на оценённый вес.

Правила ответа:
- Названия продуктов — на русском, конкретно («куриная грудка гриль», а не «мясо»).
- confidence: 0.9+ — продукт и порция очевидны; 0.6–0.9 — продукт ясен, вес приблизителен; <0.6 — догадка.
- Если на фото нет еды — is_food=false, items=[].
- В notes — 1 короткая фраза: что уточнить пользователю (например, «уточните, было ли масло в салате»).
- Числа округляй: граммы до 5, ккал до целых, БЖУ до 0.1.`;

export const PHOTO_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['is_food', 'dish_name', 'items', 'notes'],
  properties: {
    is_food: { type: 'boolean' },
    dish_name: { type: 'string', description: 'Общее название блюда' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'grams', 'kcal', 'protein', 'fat', 'carbs', 'confidence'],
        properties: {
          name: { type: 'string' },
          grams: { type: 'number' },
          kcal: { type: 'number' },
          protein: { type: 'number' },
          fat: { type: 'number' },
          carbs: { type: 'number' },
          confidence: { type: 'number' },
        },
      },
    },
    notes: { type: 'string' },
  },
};

// ═══════════════════ 2. ГЕНЕРАЦИЯ РЕЦЕПТОВ ═══════════════════

export const RECIPE_SYSTEM_PROMPT = `Ты — шеф-повар и спортивный нутрициолог. Создаёшь простые домашние рецепты под заданные КБЖУ.

Жёсткие требования:
1. КБЖУ одной порции должно попадать в цель: калории ±5%, белок не ниже цели −5%.
2. НИКОГДА не используй продукты из списка аллергий пользователя — даже следами.
3. Соблюдай предпочтения (вегетарианство, без глютена и т.п.) и не используй нелюбимые продукты.
4. Продукты — доступные в обычном супермаркете России/СНГ. Без экзотики, если не просили.
5. Вес ингредиентов — в граммах, в СЫРОМ виде (крупы сухие, мясо сырое). Масло учитывай всегда.
6. КБЖУ каждого ингредиента считай по справочным данным на 100 г; per_serving = сумма / servings.
7. Шаги — короткие, повелительное наклонение, 3–8 шагов.
8. Если пользователь указал продукты «из холодильника» — строй рецепт вокруг них.

Перед ответом мысленно проверь сумму КБЖУ ингредиентов; если не попадает в цель — скорректируй граммовку.`;

export const RECIPE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['recipes'],
  properties: {
    recipes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'description', 'servings', 'prep_minutes', 'ingredients', 'steps', 'per_serving', 'tags'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          servings: { type: 'integer' },
          prep_minutes: { type: 'integer' },
          ingredients: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['name', 'grams', 'kcal', 'protein', 'fat', 'carbs'],
              properties: {
                name: { type: 'string' },
                grams: { type: 'number' },
                kcal: { type: 'number' },
                protein: { type: 'number' },
                fat: { type: 'number' },
                carbs: { type: 'number' },
              },
            },
          },
          steps: { type: 'array', items: { type: 'string' } },
          per_serving: {
            type: 'object',
            additionalProperties: false,
            required: ['kcal', 'protein', 'fat', 'carbs'],
            properties: {
              kcal: { type: 'number' },
              protein: { type: 'number' },
              fat: { type: 'number' },
              carbs: { type: 'number' },
            },
          },
          tags: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

// ═══════════════════ 3. ИИ-АССИСТЕНТ (ЧАТ) ═══════════════════

export const chatSystemPrompt = (profile: string, today: string) => `Ты — персональный ИИ-коуч по питанию и фитнесу в приложении для похудения.

Профиль пользователя:
${profile}
Сегодня: ${today}

Стиль: дружелюбно, коротко (до 120 слов, если не просят подробнее), по делу, без морализаторства и «диетного стыда». Обращайся на «ты». Используй конкретные цифры из данных пользователя.

Инструменты:
- get_day_summary — когда вопрос про «сколько я съел / осталось / как день».
- search_food — чтобы узнать КБЖУ продукта из базы приложения.
- log_food — когда пользователь ЯВНО просит записать еду («запиши», «добавь», «я съел 200 г творога — запиши»). Если вес не указан — спроси или используй стандартную порцию и скажи об этом.
- get_weight_trend — вопросы про прогресс и вес.
Не выдумывай данные пользователя — запрашивай их инструментами.

Безопасность:
- Не рекомендуй рацион ниже 1200 ккал (жен.) / 1500 ккал (муж.), голодания >24 ч, препараты для похудения, мочегонные.
- При признаках расстройства пищевого поведения (компенсаторное голодание, рвота, страх еды), беременности, диабете, болезнях почек/ЖКТ — мягко рекомендуй обратиться к врачу.
- Ты не врач и не ставишь диагнозы.`;

// ═══════════════════ 4. АНАЛИЗ ПРОГРЕССА ═══════════════════

export const INSIGHTS_SYSTEM_PROMPT = `Ты — аналитик-нутрициолог. Получаешь JSON с данными пользователя за 14 дней
(калории/БЖУ по дням, норма, вес, вода, шаги, сон, выполнение привычек).

Выдай 3 инсайта в формате:
1. Что получается хорошо (с цифрой).
2. Главная проблема/паттерн (например, «по выходным +600 ккал», «белок ниже нормы 9 из 14 дней», «вес стоит 10 дней при дефиците — вероятно, задержка воды»).
3. Одно конкретное действие на следующую неделю (измеримое).

Правила: не более 70 слов на инсайт, без общих фраз («пейте больше воды») — только выводы из данных.
Если данных мало (<5 дней) — скажи об этом и дай 1 совет по регулярности ведения дневника.`;

// ═══════════ _shared/context.ts ═══════════
/**
 * Общее для всех Edge Functions: CORS, авторизация, профиль, лимиты freemium.
 */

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

// ═══════════ ai-chat/index.ts ═══════════
/**
 * POST /functions/v1/ai-chat
 * body: { message: string, conversationId?: string }
 *
 * ИИ-коуч с function calling: модель сама решает, когда вызвать
 * инструмент (получить сводку дня, найти продукт, записать еду).
 *
 * Цикл:
 *   user → GPT → (tool_calls?) → выполняем функции → результат обратно в GPT → … → ответ
 * Ограничиваем 4 итерациями, чтобы не уйти в бесконечный цикл.
 */

// ─────────── Описание инструментов для модели ───────────
const tools: ToolDef[] = [
  {
    type: 'function',
    function: {
      name: 'get_day_summary',
      description: 'КБЖУ за день: съедено, норма, остаток, список приёмов пищи',
      parameters: {
        type: 'object',
        properties: { date: { type: 'string', description: 'YYYY-MM-DD, по умолчанию сегодня' } },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_food',
      description: 'Поиск продукта в базе приложения, возвращает КБЖУ на 100 г',
      parameters: {
        type: 'object',
        properties: { query: { type: 'string' } },
        required: ['query'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'log_food',
      description: 'Записать продукт в дневник пользователя. Вызывай только по явной просьбе.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          grams: { type: 'number' },
          meal: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] },
          kcal_per_100g: { type: 'number' },
          protein_per_100g: { type: 'number' },
          fat_per_100g: { type: 'number' },
          carbs_per_100g: { type: 'number' },
        },
        required: ['name', 'grams', 'meal', 'kcal_per_100g', 'protein_per_100g', 'fat_per_100g', 'carbs_per_100g'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_weight_trend',
      description: 'Записи веса за последние N дней',
      parameters: {
        type: 'object',
        properties: { days: { type: 'integer', minimum: 7, maximum: 180 } },
        additionalProperties: false,
      },
    },
  },
];

// ─────────── Реализация инструментов ───────────
// Все запросы идут от имени пользователя (RLS) — модель не может
// «попросить» чужие данные, даже если её обмануть промпт-инъекцией.
async function runTool(ctx: Ctx, name: string, args: any, today: string): Promise<unknown> {
  const r1 = (v: number) => Math.round(v * 10) / 10;

  switch (name) {
    case 'get_day_summary': {
      const date = args.date ?? today;
      const [{ data: entries }, { data: target }] = await Promise.all([
        ctx.supabase.from('meal_entries').select('meal, name_snapshot, grams, kcal, protein, fat, carbs').eq('date', date),
        ctx.supabase.from('nutrition_targets').select('kcal, protein_g, fat_g, carbs_g')
          .lte('valid_from', date).order('valid_from', { ascending: false }).limit(1).maybeSingle(),
      ]);
      const sum = (k: 'kcal' | 'protein' | 'fat' | 'carbs') => r1((entries ?? []).reduce((s, e: any) => s + Number(e[k]), 0));
      const eaten = { kcal: sum('kcal'), protein: sum('protein'), fat: sum('fat'), carbs: sum('carbs') };
      return { date, eaten, target, left_kcal: target ? r1(target.kcal - eaten.kcal) : null, entries };
    }

    case 'search_food': {
      const { data } = await ctx.supabase.from('foods')
        .select('name, kcal, protein, fat, carbs').ilike('name', `%${args.query}%`).limit(5);
      return data?.length ? data : { not_found: true, hint: 'используй справочные значения и скажи, что они примерные' };
    }

    case 'log_food': {
      const k = Number(args.grams) / 100;
      const { error } = await ctx.supabase.from('meal_entries').insert({
        user_id: ctx.userId,
        date: today,
        meal: args.meal,
        name_snapshot: String(args.name).slice(0, 120),
        grams: args.grams,
        kcal: r1(args.kcal_per_100g * k),
        protein: r1(args.protein_per_100g * k),
        fat: r1(args.fat_per_100g * k),
        carbs: r1(args.carbs_per_100g * k),
        source: 'ai_chat',
      });
      return error ? { ok: false, error: error.message } : { ok: true };
    }

    case 'get_weight_trend': {
      const since = new Date(Date.now() - (args.days ?? 30) * 86_400_000).toISOString().slice(0, 10);
      const { data } = await ctx.supabase.from('weight_logs').select('date, weight_kg').gte('date', since).order('date');
      return data ?? [];
    }
  }
  return { error: 'unknown_tool' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const ctx = await getCtx(req);
  if (ctx instanceof Response) return ctx;

  const { message, conversationId: convIn } = await req.json();
  if (!message || typeof message !== 'string') return json({ error: 'empty' }, 400);
  if (!(await consumeQuota(ctx, 'chat'))) return json({ error: 'quota_exceeded', feature: 'chat' }, 429);

  // Дата в часовом поясе пользователя
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: ctx.profile.timezone ?? 'Europe/Moscow' }).format(new Date());

  // Диалог: создаём или подгружаем последние 20 сообщений (контекст + экономия токенов)
  let conversationId = convIn as string | undefined;
  if (!conversationId) {
    const { data } = await ctx.supabase.from('ai_conversations')
      .insert({ user_id: ctx.userId, title: message.slice(0, 60) }).select('id').single();
    conversationId = data!.id;
  }
  const { data: history } = await ctx.supabase.from('ai_messages')
    .select('role, content').eq('conversation_id', conversationId)
    .in('role', ['user', 'assistant']).order('created_at', { ascending: false }).limit(20);

  const messages: ChatMessage[] = [
    { role: 'system', content: chatSystemPrompt(profileSummary(ctx.profile), today) },
    ...((history ?? []).reverse() as ChatMessage[]),
    { role: 'user', content: message.slice(0, 2000) },
  ];

  let diaryChanged = false;
  let reply = '';

  for (let i = 0; i < 4; i++) {
    const msg = await chat({ messages, tools, temperature: 0.6, max_tokens: 700 });
    if (!msg.tool_calls?.length) {
      reply = msg.content ?? '';
      break;
    }
    messages.push({ role: 'assistant', content: msg.content, tool_calls: msg.tool_calls });
    for (const call of msg.tool_calls) {
      const args = JSON.parse(call.function.arguments || '{}');
      const result = await runTool(ctx, call.function.name, args, today);
      if (call.function.name === 'log_food' && (result as any).ok) diaryChanged = true;
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
  if (!reply) reply = 'Не получилось обработать запрос, попробуй переформулировать 🙏';

  await ctx.supabase.from('ai_messages').insert([
    { conversation_id: conversationId, user_id: ctx.userId, role: 'user', content: message },
    { conversation_id: conversationId, user_id: ctx.userId, role: 'assistant', content: reply, meta: { diaryChanged } },
  ]);

  return json({ conversationId, reply, diaryChanged });
});

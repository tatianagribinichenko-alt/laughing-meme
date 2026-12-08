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
import { chat, type ChatMessage, type ToolDef } from '../_shared/openai.ts';
import { chatSystemPrompt } from '../_shared/prompts.ts';
import { consumeQuota, corsHeaders, getCtx, json, profileSummary, type Ctx } from '../_shared/context.ts';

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

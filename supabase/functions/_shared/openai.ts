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

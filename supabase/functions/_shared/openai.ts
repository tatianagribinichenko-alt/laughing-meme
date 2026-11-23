/**
 * Минимальный клиент OpenAI Chat Completions через fetch (без SDK —
 * меньше холодный старт Edge Function).
 *
 * Ключ берётся из секрета: `supabase secrets set OPENAI_API_KEY=sk-...`
 */

export const MODEL = Deno.env.get('OPENAI_MODEL') ?? 'gpt-4o';
export const MODEL_MINI = Deno.env.get('OPENAI_MODEL_MINI') ?? 'gpt-4o-mini';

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
  const body: Record<string, unknown> = {
    model: opts.model ?? MODEL,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.4,
    max_tokens: opts.max_tokens ?? 1500,
  };
  if (opts.tools) body.tools = opts.tools;
  if (opts.jsonSchema) {
    body.response_format = {
      type: 'json_schema',
      json_schema: { name: opts.jsonSchema.name, strict: true, schema: opts.jsonSchema.schema },
    };
  }

  // Повтор при 429/5xx: до 3 попыток с экспоненциальной паузой
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45_000),
    });
    if (res.ok) {
      const json = await res.json();
      return json.choices[0].message as { content: string | null; tool_calls?: ToolCall[]; refusal?: string };
    }
    if (res.status !== 429 && res.status < 500) {
      throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
    }
    await new Promise((r) => setTimeout(r, 800 * 2 ** attempt));
  }
  throw new Error('OpenAI unavailable');
}

/** Хелпер: запрос со схемой → сразу распарсенный объект */
export async function chatJson<T>(opts: ChatOptions & { jsonSchema: NonNullable<ChatOptions['jsonSchema']> }): Promise<T> {
  const msg = await chat(opts);
  if (msg.refusal) throw new Error(`refusal: ${msg.refusal}`);
  return JSON.parse(msg.content ?? '{}') as T;
}

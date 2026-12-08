/**
 * ai.ts — клиентская обёртка над ИИ-функциями.
 *
 * Поток «фото → КБЖУ»:
 *  1. сжимаем фото до 1024 px (экономим трафик и токены OpenAI: ~3× дешевле);
 *  2. загружаем в Supabase Storage (bucket food-photos/{userId}/...);
 *  3. вызываем Edge Function analyze-food-photo с путём к файлу;
 *  4. функция возвращает список продуктов с граммовкой и КБЖУ —
 *     пользователь ПРОВЕРЯЕТ и правит граммы, потом сохраняет.
 */
import * as ImageManipulator from 'expo-image-manipulator';
import { supabase } from '@/lib/supabase';
import type { AiRecipe, PhotoAnalysis } from '@/types/database';

/** Ошибка лимита free-тарифа — UI показывает paywall */
export class QuotaExceededError extends Error {
  constructor(public feature: string) {
    super('quota_exceeded');
  }
}

async function invoke<T>(fn: string, body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body: body as Record<string, unknown> });
  if (error) {
    // FunctionsHttpError содержит Response в error.context
    const status = (error as any).context?.status;
    if (status === 429) throw new QuotaExceededError(fn);
    throw error;
  }
  return data as T;
}

export async function analyzeFoodPhoto(localUri: string, hint?: string): Promise<PhotoAnalysis> {
  // 1. сжатие
  const img = await ImageManipulator.manipulateAsync(localUri, [{ resize: { width: 1024 } }], {
    compress: 0.7,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  // 2. загрузка
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('not_authenticated');
  const path = `${auth.user.id}/${Date.now()}.jpg`;
  const bytes = await (await fetch(img.uri)).arrayBuffer();
  const { error: upErr } = await supabase.storage
    .from('food-photos')
    .upload(path, bytes, { contentType: 'image/jpeg' });
  if (upErr) throw upErr;

  // 3. анализ
  return invoke<PhotoAnalysis>('analyze-food-photo', { storagePath: path, hint });
}

export interface ChatReply {
  conversationId: string;
  reply: string;
  /** Если ИИ через function calling добавил еду в дневник — обновим экран */
  diaryChanged: boolean;
}

export function sendChatMessage(message: string, conversationId?: string) {
  return invoke<ChatReply>('ai-chat', { message, conversationId });
}

export interface RecipeRequest {
  kcal: number;
  protein?: number;
  fat?: number;
  carbs?: number;
  meal?: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  ingredientsAtHome?: string[]; // «что есть в холодильнике»
  maxMinutes?: number;
  count?: number; // сколько вариантов
}

export function generateRecipes(req: RecipeRequest) {
  return invoke<{ recipes: AiRecipe[] }>('generate-recipe', req);
}

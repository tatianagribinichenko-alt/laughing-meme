/**
 * Клиент Supabase для приложения.
 * Сессия хранится в AsyncStorage → пользователь остаётся залогинен.
 *
 * ВАЖНО: в приложении только публичный anon-ключ. Ключ OpenAI НИКОГДА
 * не кладём в мобильное приложение — его легко достать из сборки.
 * Все вызовы ИИ идут через Edge Functions (supabase/functions/*).
 */
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

/** Локальная дата YYYY-MM-DD (toISOString дал бы UTC → «вчера» после полуночи) */
export function localDate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

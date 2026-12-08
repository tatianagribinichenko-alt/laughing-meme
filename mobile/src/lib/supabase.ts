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

// Перенесено в lib/date.ts; реэкспорт — чтобы не менять существующие импорты
export { localDate } from './date';

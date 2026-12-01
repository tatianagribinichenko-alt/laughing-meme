/**
 * demo.ts — демо-режим: приложение работает БЕЗ Supabase на тестовых данных.
 * Включается переменной EXPO_PUBLIC_DEMO=1. Нужен, чтобы показать UI
 * (клиенту, в портфолио, на скриншотах), пока бэкенд не настроен.
 */
import type { Macros } from './nutrition';
import type { MealEntry } from '@/types/database';

export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

/** Норма из онбординга (в демо хранится в памяти, а не в БД) */
export const demoState: { target: Macros } = {
  target: { kcal: 1465, protein: 140, fat: 57, carbs: 98 },
};

const e = (id: string, meal: MealEntry['meal'], name: string, grams: number,
  kcal: number, protein: number, fat: number, carbs: number, source: MealEntry['source'] = 'search'): MealEntry => ({
  id, user_id: 'demo', date: '', meal, food_id: null, recipe_id: null, photo_id: null,
  name_snapshot: name, grams, kcal, protein, fat, carbs, source, created_at: '',
});

export const demoEntries: MealEntry[] = [
  e('1', 'breakfast', 'Овсянка на воде', 200, 176, 6.2, 3.4, 30.6),
  e('2', 'breakfast', 'Яйцо куриное', 110, 172, 14, 12, 0.8),
  e('3', 'lunch', 'Гречка отварная', 180, 198, 7.6, 2, 37.4, 'photo'),
  e('4', 'lunch', 'Куриная грудка гриль', 150, 248, 45, 6.3, 0),
  e('5', 'snack', 'Творог 5%', 150, 181, 25.5, 7.5, 4.5, 'barcode'),
];

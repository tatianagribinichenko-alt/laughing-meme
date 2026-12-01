/**
 * demo.ts — демо-режим: приложение работает БЕЗ Supabase на тестовых данных.
 * Включается переменной EXPO_PUBLIC_DEMO=1. Нужен, чтобы показать UI
 * (клиенту, в портфолио, на скриншотах), пока бэкенд не настроен.
 */
import type { Macros } from './nutrition';
import { localDate } from './supabase';
import type { Food, MealEntry } from '@/types/database';

export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

/** Норма из онбординга (в демо хранится в памяти, а не в БД) */
export const demoState: { target: Macros } = {
  target: { kcal: 1465, protein: 140, fat: 57, carbs: 98 },
};

const e = (id: string, meal: MealEntry['meal'], name: string, grams: number,
  kcal: number, protein: number, fat: number, carbs: number, source: MealEntry['source'] = 'search'): MealEntry => ({
  id, user_id: 'demo', date: localDate(), meal, food_id: null, recipe_id: null, photo_id: null,
  name_snapshot: name, grams, kcal, protein, fat, carbs, source, created_at: '',
});

export const demoEntries: MealEntry[] = [
  e('1', 'breakfast', 'Овсянка на воде', 200, 176, 6.2, 3.4, 30.6),
  e('2', 'breakfast', 'Яйцо куриное', 110, 172, 14, 12, 0.8),
  e('3', 'lunch', 'Гречка отварная', 180, 198, 7.6, 2, 37.4, 'photo'),
  e('4', 'lunch', 'Куриная грудка гриль', 150, 248, 45, 6.3, 0),
  e('5', 'snack', 'Творог 5%', 150, 181, 25.5, 7.5, 4.5, 'barcode'),
];

// ─────────── Общее хранилище дневника ───────────
// Один список на всё приложение: запись, добавленная на экране «Добавить»,
// сразу видна в «Дневнике». Экраны подписываются через useSyncExternalStore.
let entries = demoEntries;
const listeners = new Set<() => void>();

export const demoDiary = {
  get: () => entries,
  update(fn: (prev: MealEntry[]) => MealEntry[]) {
    entries = fn(entries); // новый массив → React увидит изменение
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

// ─────────── База продуктов (КБЖУ на 100 г) ───────────
const f = (id: string, name: string, kcal: number, protein: number, fat: number, carbs: number,
  servings?: Food['servings'], is_dish = false): Food => ({
  id, name, brand: null, barcode: null, kcal, protein, fat, carbs, is_dish, servings,
});

export const demoFoods: Food[] = [
  f('f1', 'Яйцо куриное', 157, 12.7, 11.5, 0.7, [{ label: '1 шт', grams: 55 }]),
  f('f2', 'Овсяные хлопья (сухие)', 352, 12.3, 6.2, 61.8, [{ label: '1 порция', grams: 50 }]),
  f('f3', 'Гречка отварная', 110, 4.2, 1.1, 21.3, [{ label: '1 порция', grams: 150 }]),
  f('f4', 'Рис белый отварной', 116, 2.2, 0.5, 24.9, [{ label: '1 порция', grams: 150 }]),
  f('f5', 'Макароны отварные', 112, 3.5, 0.4, 23.2, [{ label: '1 порция', grams: 150 }]),
  f('f6', 'Картофель отварной', 82, 2, 0.4, 16.7, [{ label: '1 шт', grams: 100 }]),
  f('f7', 'Куриная грудка отварная', 137, 29.8, 1.8, 0.5, [{ label: '1 филе', grams: 180 }]),
  f('f8', 'Куриная грудка гриль', 165, 30, 4.2, 0),
  f('f9', 'Говядина тушёная', 232, 16.8, 18.3, 0),
  f('f10', 'Индейка (филе) запечённая', 140, 28, 3, 0),
  f('f11', 'Лосось запечённый', 190, 22, 11, 0, [{ label: '1 стейк', grams: 150 }]),
  f('f12', 'Творог 5%', 121, 17.2, 5, 1.8, [{ label: '1 пачка', grams: 200 }]),
  f('f13', 'Творог 0%', 71, 16.5, 0.5, 1.3, [{ label: '1 пачка', grams: 200 }]),
  f('f14', 'Йогурт греческий 2%', 66, 8, 2, 4, [{ label: '1 стакан', grams: 140 }]),
  f('f15', 'Молоко 2.5%', 52, 2.8, 2.5, 4.7, [{ label: '1 стакан', grams: 250 }]),
  f('f16', 'Сыр твёрдый', 356, 24, 29, 0, [{ label: '1 ломтик', grams: 20 }]),
  f('f17', 'Хлеб ржаной', 207, 6.6, 1.2, 39.8, [{ label: '1 кусок', grams: 30 }]),
  f('f18', 'Хлеб цельнозерновой', 247, 13, 3.4, 41, [{ label: '1 кусок', grams: 30 }]),
  f('f19', 'Банан', 89, 1.1, 0.3, 22.8, [{ label: '1 шт', grams: 120 }]),
  f('f20', 'Яблоко', 52, 0.3, 0.2, 13.8, [{ label: '1 шт', grams: 180 }]),
  f('f21', 'Огурец', 15, 0.7, 0.1, 3, [{ label: '1 шт', grams: 120 }]),
  f('f22', 'Помидор', 20, 0.9, 0.2, 4.2, [{ label: '1 шт', grams: 120 }]),
  f('f23', 'Авокадо', 160, 2, 14.7, 8.5, [{ label: '½ шт', grams: 70 }]),
  f('f24', 'Масло оливковое', 884, 0, 100, 0, [{ label: '1 ст.л.', grams: 10 }]),
  f('f25', 'Орехи грецкие', 654, 15.2, 65.2, 7, [{ label: 'горсть', grams: 30 }]),
  f('f26', 'Арахисовая паста', 588, 25, 50, 20, [{ label: '1 ст.л.', grams: 15 }]),
  f('f27', 'Протеиновый коктейль (на воде)', 375, 75, 5, 7, [{ label: '1 скуп', grams: 30 }]),
  f('f28', 'Борщ', 49, 1.1, 2.2, 6.7, [{ label: '1 тарелка', grams: 300 }], true),
  f('f29', 'Салат «Цезарь» с курицей', 190, 11, 13, 7, [{ label: '1 порция', grams: 200 }], true),
  f('f30', 'Сырники', 220, 13, 9, 21, [{ label: '1 шт', grams: 50 }], true),
  f('f31', 'Плов с курицей', 170, 8, 6, 22, [{ label: '1 порция', grams: 250 }], true),
  f('f32', 'Кофе с молоком без сахара', 30, 1.5, 1.5, 2.5, [{ label: '1 чашка', grams: 200 }]),
];

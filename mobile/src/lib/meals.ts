/** meals.ts — приёмы пищи (чистые функции) */
import type { MealType } from '@/types/database';

/** Приём пищи по времени: открыл в 13:00 — скорее всего, это обед */
export function mealByTime(d = new Date()): MealType {
  const h = d.getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  if (h < 21) return 'dinner';
  return 'snack';
}

export const MEAL_TITLES: Record<MealType, string> = {
  breakfast: 'Завтрак',
  lunch: 'Обед',
  dinner: 'Ужин',
  snack: 'Перекус',
};

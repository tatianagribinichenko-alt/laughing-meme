/** habits.ts — серии и история привычек (чистые функции, без React) */
import { shiftDate } from './date';

/** Последние N дат, от старой к новой (для календаря-«тепловой карты») */
export function lastNDates(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftDate(today, i - n + 1));
}

/**
 * Серия дней подряд, когда привычка выполнена (value >= target).
 * Если сегодня ещё не выполнена — считаем со вчера: день не закончился,
 * и серия не должна «сгорать» в 9 утра.
 */
export function habitStreak(values: Record<string, number>, target: number, today: string): number {
  let day = (values[today] ?? 0) >= target ? today : shiftDate(today, -1);
  let streak = 0;
  while ((values[day] ?? 0) >= target) {
    streak++;
    day = shiftDate(day, -1);
  }
  return streak;
}

/** Процент выполненных дней за период */
export function completionRate(values: Record<string, number>, target: number, dates: string[]): number {
  if (!dates.length) return 0;
  return dates.filter((d) => (values[d] ?? 0) >= target).length / dates.length;
}

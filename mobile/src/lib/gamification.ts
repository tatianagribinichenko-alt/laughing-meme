/**
 * gamification.ts — серии (streaks), опыт (XP) и уровни.
 * Чистые функции; сохранение в таблицы streaks / profiles делает вызывающий код.
 */

export interface StreakState {
  current: number;
  longest: number;
  lastDate: string | null; // YYYY-MM-DD
  freezesLeft: number;
}

function daysBetween(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/**
 * Отмечает день как выполненный.
 *  - тот же день → без изменений;
 *  - следующий день → серия +1;
 *  - пропуск ровно одного дня и есть «заморозка» → серия сохраняется (+1),
 *    заморозка тратится (снижает «всё бросить» после одного срыва);
 *  - иначе серия начинается заново.
 */
export function registerDay(s: StreakState, today: string): StreakState {
  if (s.lastDate === today) return s;

  let current = 1;
  let freezesLeft = s.freezesLeft;

  if (s.lastDate) {
    const gap = daysBetween(s.lastDate, today);
    if (gap === 1) current = s.current + 1;
    else if (gap === 2 && freezesLeft > 0) {
      current = s.current + 1;
      freezesLeft -= 1;
    }
  }

  return { current, longest: Math.max(s.longest, current), lastDate: today, freezesLeft };
}

/** XP за действия — подталкиваем к полезным привычкам, а не к «кликам» */
export const XP_REWARDS = {
  log_meal: 5,
  log_photo: 8,
  hit_water: 10,
  hit_macros: 20, // попадание в КБЖУ ±5%
  complete_task: 3,
  workout: 25,
  weigh_in: 5,
} as const;

/** Кривая уровней: для уровня n нужно 100 × n^1.5 XP суммарно */
export function xpForLevel(level: number): number {
  return Math.round(100 * Math.pow(level - 1, 1.5));
}

export function levelFromXp(xp: number): { level: number; progress: number; toNext: number } {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, progress: (xp - base) / (next - base), toNext: next - xp };
}

/** Проверка «попал в норму» для бейджа macro_hit */
export function hitTargets(
  consumed: { kcal: number; protein: number },
  target: { kcal: number; protein: number },
  tolerance = 0.05,
): boolean {
  const kcalOk = Math.abs(consumed.kcal - target.kcal) / target.kcal <= tolerance;
  const proteinOk = consumed.protein >= target.protein * (1 - tolerance);
  return kcalOk && proteinOk;
}

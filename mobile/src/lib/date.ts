/** date.ts — работа с датами в формате YYYY-MM-DD (локальное время, без React) */

/** Локальная дата YYYY-MM-DD (toISOString дал бы UTC → «вчера» после полуночи) */
export function localDate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Сдвиг даты на N дней. Полдень — защита от перехода на летнее время */
export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

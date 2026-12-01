/** schedule.ts — чистые функции распорядка дня (без React, легко тестировать) */
import type { ScheduleTask } from '@/types/database';

/** ISO-день недели: 1=Пн … 7=Вс (в JS getDay() даёт 0=Вс) */
export function isoWeekday(d: Date): number {
  return d.getDay() === 0 ? 7 : d.getDay();
}

/**
 * Задачи на сегодня, которые ещё впереди (начиная с текущей минуты),
 * отсортированы по времени. Чистая функция — легко тестировать.
 */
export function upcomingTasks(tasks: ScheduleTask[], now: Date, date: string, limit = 3): ScheduleTask[] {
  const nowHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const wd = isoWeekday(now);
  return tasks
    .filter((t) => (t.one_off_date ? t.one_off_date === date : t.days_of_week.includes(wd)))
    .filter((t) => t.time_of_day.slice(0, 5) >= nowHM) // строки 'HH:MM' сравниваются корректно
    .sort((a, b) => a.time_of_day.localeCompare(b.time_of_day))
    .slice(0, limit);
}

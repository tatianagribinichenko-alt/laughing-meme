/** schedule.ts — чистые функции распорядка дня (без React, легко тестировать) */
import type { ScheduleTask } from '@/types/database';

/** Время в формате ЧЧ:ММ (00:00–23:59). Принимает и «8:30» → вернёт «08:30» */
export function normalizeTime(input: string): string | null {
  const m = input.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/** Задачи на конкретный день (повторяющиеся по дню недели + разовые), по времени */
export function tasksForDay(tasks: ScheduleTask[], date: string): ScheduleTask[] {
  const wd = isoWeekday(new Date(`${date}T12:00:00`));
  return tasks
    .filter((t) => (t.one_off_date ? t.one_off_date === date : t.days_of_week.includes(wd)))
    .sort((a, b) => a.time_of_day.localeCompare(b.time_of_day));
}

/** Подпись повтора: «каждый день», «будни», «Пн, Ср, Пт» */
export function repeatLabel(days: number[]): string {
  const s = [...days].sort().join(',');
  if (s === '1,2,3,4,5,6,7') return 'каждый день';
  if (s === '1,2,3,4,5') return 'будни';
  if (s === '6,7') return 'выходные';
  const names = ['', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  return [...days].sort().map((d) => names[d]).join(', ');
}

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

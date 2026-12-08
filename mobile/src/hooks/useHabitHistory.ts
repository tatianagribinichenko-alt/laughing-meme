/**
 * useHabitHistory — значения привычек за последние N дней
 * для календаря и серий на вкладке «Привычки».
 * Возвращает словарь { habitId: { 'YYYY-MM-DD': value } }.
 */
import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { DEMO, demoHabitLogs } from '@/lib/demo';
import { shiftDate } from '@/lib/date';

export type HabitHistory = Record<string, Record<string, number>>;

export function useHabitHistory(today: string, days = 30): HabitHistory {
  return DEMO ? useHistoryDemo() : useHistoryLive(today, days);
}

function useHistoryDemo(): HabitHistory {
  const logs = useSyncExternalStore(demoHabitLogs.subscribe, demoHabitLogs.get);
  const out: HabitHistory = {};
  for (const [key, value] of Object.entries(logs)) {
    const [habitId, date] = key.split('|');
    (out[habitId] ??= {})[date] = value;
  }
  return out;
}

function useHistoryLive(today: string, days: number): HabitHistory {
  const { data } = useQuery({
    // ключ включает 'habits', поэтому отметка на «Сегодня» обновит и историю
    queryKey: ['habits', 'history', today, days],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('habit_logs')
        .select('habit_id, date, value')
        .gte('date', shiftDate(today, -(days - 1)));
      if (error) throw error;
      const out: HabitHistory = {};
      for (const r of data ?? []) (out[r.habit_id as string] ??= {})[r.date as string] = Number(r.value);
      return out;
    },
  });
  return data ?? {};
}

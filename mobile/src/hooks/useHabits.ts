/**
 * useHabits — привычки пользователя и их значения за день.
 *
 * Хранение: habits (что отслеживаем) + habit_logs (значение за дату).
 * Вода — тоже привычка (kind='water'), поэтому один механизм на всё.
 * setValue делает upsert: первая запись за день создаётся, следующие — обновляют её.
 */
import { useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { DEMO, demoHabitLogs, demoHabits } from '@/lib/demo';
import type { Habit, HabitWithValue } from '@/types/database';

export interface HabitsApi {
  isLoading: boolean;
  habits: HabitWithValue[];
  setValue: (habitId: string, value: number) => void;
}

export function useHabits(date: string): HabitsApi {
  return DEMO ? useHabitsDemo(date) : useHabitsLive(date);
}

function useHabitsDemo(date: string): HabitsApi {
  const logs = useSyncExternalStore(demoHabitLogs.subscribe, demoHabitLogs.get);
  return {
    isLoading: false,
    habits: demoHabits.map((h) => ({ ...h, value: logs[`${h.id}|${date}`] ?? 0 })),
    setValue: (id, value) => demoHabitLogs.update((p) => ({ ...p, [`${id}|${date}`]: value })),
  };
}

function useHabitsLive(date: string): HabitsApi {
  const qc = useQueryClient();
  const key = ['habits', date];

  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const [{ data: habits, error }, { data: logs }] = await Promise.all([
        supabase.from('habits').select('id, kind, title, icon, target_value, unit, sort_order').eq('is_active', true).order('sort_order'),
        supabase.from('habit_logs').select('habit_id, value').eq('date', date),
      ]);
      if (error) throw error;
      const byId = new Map((logs ?? []).map((l) => [l.habit_id as string, Number(l.value)]));
      return (habits as Habit[]).map((h) => ({ ...h, value: byId.get(h.id) ?? 0 }));
    },
  });

  const mutation = useMutation({
    mutationFn: async ({ id, value }: { id: string; value: number }) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase
        .from('habit_logs')
        .upsert({ habit_id: id, user_id: u.user!.id, date, value }, { onConflict: 'habit_id,date' });
      if (error) throw error;
    },
    // Оптимистично: стакан воды засчитывается мгновенно, без ожидания сервера
    onMutate: async ({ id, value }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<HabitWithValue[]>(key);
      qc.setQueryData<HabitWithValue[]>(key, (old = []) => old.map((h) => (h.id === id ? { ...h, value } : h)));
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });

  return {
    isLoading: query.isLoading,
    habits: query.data ?? [],
    setValue: (id, value) => mutation.mutate({ id, value }),
  };
}

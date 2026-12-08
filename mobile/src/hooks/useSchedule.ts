/**
 * useSchedule — распорядок дня: задачи, отметки «выполнено», CRUD.
 *
 * После любого изменения задач пересоздаём локальные напоминания
 * (syncScheduleReminders) — на телефоне они срабатывают без интернета.
 * В браузере уведомлений нет, поэтому там синхронизацию пропускаем.
 */
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { DEMO, demoCompletions, demoTaskStore } from '@/lib/demo';
import type { ScheduleTask } from '@/types/database';

export type TaskDraft = Omit<ScheduleTask, 'id'> & { id?: string };

export interface ScheduleApi {
  tasks: ScheduleTask[]; // все активные задачи (фильтр по дню — tasksForDay)
  isDone: (taskId: string) => boolean;
  toggleDone: (taskId: string) => void;
  saveTask: (draft: TaskDraft) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
}

/** Пересоздать напоминания (только на телефоне) */
async function syncReminders(tasks: ScheduleTask[]) {
  if (Platform.OS === 'web') return;
  // Ленивая загрузка: модуль уведомлений нужен только на телефоне
  const { syncScheduleReminders } = await import('@/lib/notifications');
  await syncScheduleReminders(
    tasks.map((t) => ({ ...t, remind_before_min: t.remind_before_min ?? 0, is_active: true })),
  );
}

export function useSchedule(date: string): ScheduleApi {
  return DEMO ? useScheduleDemo(date) : useScheduleLive(date);
}

function useScheduleDemo(date: string): ScheduleApi {
  const tasks = useSyncExternalStore(demoTaskStore.subscribe, demoTaskStore.get);
  const done = useSyncExternalStore(demoCompletions.subscribe, demoCompletions.get);
  return {
    tasks,
    isDone: (id) => !!done[`${id}|${date}`],
    toggleDone: (id) => demoCompletions.update((p) => ({ ...p, [`${id}|${date}`]: !p[`${id}|${date}`] })),
    saveTask: async (draft) => {
      demoTaskStore.update((p) =>
        draft.id ? p.map((t) => (t.id === draft.id ? { ...t, ...draft, id: t.id } : t)) : [...p, { ...draft, id: `t${Date.now()}` }],
      );
      await syncReminders(demoTaskStore.get());
    },
    deleteTask: async (id) => {
      demoTaskStore.update((p) => p.filter((t) => t.id !== id));
      await syncReminders(demoTaskStore.get());
    },
  };
}

const FIELDS = 'id, title, category, time_of_day, days_of_week, one_off_date, remind_before_min';

function useScheduleLive(date: string): ScheduleApi {
  const qc = useQueryClient();

  const tasksQ = useQuery({
    queryKey: ['schedule'],
    queryFn: async () => {
      const { data, error } = await supabase.from('schedule_tasks').select(FIELDS).eq('is_active', true);
      if (error) throw error;
      return data as ScheduleTask[];
    },
  });

  const doneKey = ['task-completions', date];
  const doneQ = useQuery({
    queryKey: doneKey,
    queryFn: async () => {
      const { data } = await supabase.from('task_completions').select('task_id').eq('date', date);
      return new Set((data ?? []).map((r) => r.task_id as string));
    },
  });

  const toggle = useMutation({
    mutationFn: async (taskId: string) => {
      if (doneQ.data?.has(taskId)) {
        await supabase.from('task_completions').delete().eq('task_id', taskId).eq('date', date);
      } else {
        const { data: u } = await supabase.auth.getUser();
        await supabase.from('task_completions').insert({ task_id: taskId, user_id: u.user!.id, date });
      }
    },
    // Оптимистично: галочка ставится сразу
    onMutate: (taskId) => {
      const prev = qc.getQueryData<Set<string>>(doneKey);
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      qc.setQueryData(doneKey, next);
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(doneKey, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: doneKey }),
  });

  async function refreshAndSync() {
    await qc.invalidateQueries({ queryKey: ['schedule'] });
    const fresh = qc.getQueryData<ScheduleTask[]>(['schedule']) ?? [];
    await syncReminders(fresh);
  }

  return {
    tasks: tasksQ.data ?? [],
    isDone: (id) => !!doneQ.data?.has(id),
    toggleDone: (id) => toggle.mutate(id),
    saveTask: async ({ id, ...fields }) => {
      if (id) {
        const { error } = await supabase.from('schedule_tasks').update(fields).eq('id', id);
        if (error) throw error;
      } else {
        const { data: u } = await supabase.auth.getUser();
        const { error } = await supabase.from('schedule_tasks').insert({ ...fields, user_id: u.user!.id });
        if (error) throw error;
      }
      await refreshAndSync();
    },
    deleteTask: async (id) => {
      // «Мягкое» удаление: история выполнений сохраняется
      const { error } = await supabase.from('schedule_tasks').update({ is_active: false }).eq('id', id);
      if (error) throw error;
      await refreshAndSync();
    },
  };
}

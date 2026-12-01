/**
 * useToday — данные для шапки и блока «Дальше по плану»:
 * серия дней, уровень и ближайшие задачи распорядка.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { DEMO, demoProgress, demoTasks } from '@/lib/demo';
import { levelFromXp } from '@/lib/gamification';
import { upcomingTasks } from '@/lib/schedule';
import type { ScheduleTask } from '@/types/database';

export function useToday(date: string) {
  const query = useQuery({
    queryKey: ['today-meta', date],
    queryFn: async () => {
      if (DEMO) return { streak: demoProgress.streak, xp: demoProgress.xp, tasks: demoTasks };
      const [{ data: streak }, { data: profile }, { data: tasks }] = await Promise.all([
        supabase.from('streaks').select('current').eq('kind', 'diary').maybeSingle(),
        supabase.from('profiles').select('xp').single(),
        supabase.from('schedule_tasks').select('id, title, category, time_of_day, days_of_week, one_off_date').eq('is_active', true),
      ]);
      return { streak: streak?.current ?? 0, xp: profile?.xp ?? 0, tasks: (tasks ?? []) as ScheduleTask[] };
    },
  });

  const d = query.data;
  return {
    streak: d?.streak ?? 0,
    level: levelFromXp(d?.xp ?? 0),
    upcoming: upcomingTasks(d?.tasks ?? [], new Date(), date),
  };
}

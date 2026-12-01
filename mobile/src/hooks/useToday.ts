/**
 * useToday — данные для шапки и блока «Дальше по плану»:
 * серия дней, уровень и ближайшие НЕвыполненные задачи распорядка.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { DEMO, demoProgress } from '@/lib/demo';
import { levelFromXp } from '@/lib/gamification';
import { upcomingTasks } from '@/lib/schedule';
import { useSchedule } from './useSchedule';

export function useToday(date: string) {
  const schedule = useSchedule(date); // задачи из общего источника → правки на «Плане» видны сразу

  const query = useQuery({
    queryKey: ['today-meta', date],
    queryFn: async () => {
      if (DEMO) return { streak: demoProgress.streak, xp: demoProgress.xp };
      const [{ data: streak }, { data: profile }] = await Promise.all([
        supabase.from('streaks').select('current').eq('kind', 'diary').maybeSingle(),
        supabase.from('profiles').select('xp').single(),
      ]);
      return { streak: streak?.current ?? 0, xp: profile?.xp ?? 0 };
    },
  });

  const d = query.data;
  const pending = schedule.tasks.filter((t) => !schedule.isDone(t.id));
  return {
    streak: d?.streak ?? 0,
    level: levelFromXp(d?.xp ?? 0),
    upcoming: upcomingTasks(pending, new Date(), date),
  };
}

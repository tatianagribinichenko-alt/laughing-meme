/**
 * useDiary — данные дневника за день + мутации (добавить/удалить).
 *
 * TanStack Query даёт: кэш, автообновление, и «оптимистичные обновления» —
 * запись появляется в UI мгновенно, а если сервер вернёт ошибку,
 * откатывается. Для дневника это критично: пользователь не ждёт спиннер.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { supabase } from '@/lib/supabase';
import { DEMO, demoDiary, demoState } from '@/lib/demo';
import { sumMacros, type Macros } from '@/lib/nutrition';
import type { MealEntry, MealType, NewMealEntry, NutritionTarget } from '@/types/database';

const diaryKey = (date: string) => ['diary', date] as const;

/** Демо: тот же интерфейс, данные в памяти (DEMO — константа, порядок хуков стабилен) */
function useDiaryDemo(date: string) {
  // Подписка на общее хранилище: любой экран видит изменения сразу
  const all = useSyncExternalStore(demoDiary.subscribe, demoDiary.get);
  const entries = all.filter((e) => e.date === date);
  const byMeal: Record<MealType, MealEntry[]> = { breakfast: [], lunch: [], dinner: [], snack: [] };
  for (const e of entries) byMeal[e.meal].push(e);
  return {
    isLoading: false,
    byMeal,
    consumed: sumMacros(entries),
    target: demoState.target,
    waterTargetMl: 2000,
    addEntry: async (entry: NewMealEntry) => {
      const full = { ...entry, id: String(Date.now()), user_id: 'demo', created_at: '' } as MealEntry;
      demoDiary.update((p) => [...p, full]);
      return full;
    },
    deleteEntry: (id: string) => demoDiary.update((p) => p.filter((e) => e.id !== id)),
    refetch: async () => undefined,
  };
}

export function useDiary(date: string) {
  return DEMO ? useDiaryDemo(date) : useDiaryLive(date);
}

function useDiaryLive(date: string) {
  const qc = useQueryClient();

  const entriesQuery = useQuery({
    queryKey: diaryKey(date),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('meal_entries')
        .select('*')
        .eq('date', date)
        .order('created_at');
      if (error) throw error;
      return data as MealEntry[];
    },
  });

  // Норма, действующая на эту дату (последняя запись с valid_from <= date)
  const targetQuery = useQuery({
    queryKey: ['target', date],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nutrition_targets')
        .select('kcal, protein_g, fat_g, carbs_g, water_ml')
        .lte('valid_from', date)
        .order('valid_from', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as NutritionTarget | null;
    },
  });

  const addEntry = useMutation({
    mutationFn: async (entry: NewMealEntry) => {
      const { data, error } = await supabase.from('meal_entries').insert(entry).select().single();
      if (error) throw error;
      return data as MealEntry;
    },
    onMutate: async (entry) => {
      await qc.cancelQueries({ queryKey: diaryKey(date) });
      const prev = qc.getQueryData<MealEntry[]>(diaryKey(date));
      const temp = { ...entry, id: `temp-${Date.now()}`, user_id: '', created_at: new Date().toISOString() };
      qc.setQueryData<MealEntry[]>(diaryKey(date), (old = []) => [...old, temp as MealEntry]);
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(diaryKey(date), ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: diaryKey(date) }),
  });

  const deleteEntry = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('meal_entries').delete().eq('id', id);
      if (error) throw error;
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: diaryKey(date) });
      const prev = qc.getQueryData<MealEntry[]>(diaryKey(date));
      qc.setQueryData<MealEntry[]>(diaryKey(date), (old = []) => old.filter((e) => e.id !== id));
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(diaryKey(date), ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: diaryKey(date) }),
  });

  // Производные данные — группировка по приёмам и итоги
  const entries = entriesQuery.data ?? [];
  const byMeal: Record<MealType, MealEntry[]> = { breakfast: [], lunch: [], dinner: [], snack: [] };
  for (const e of entries) byMeal[e.meal].push(e);

  const consumed: Macros = sumMacros(entries);
  const t = targetQuery.data;
  const target: Macros = t
    ? { kcal: t.kcal, protein: t.protein_g, fat: t.fat_g, carbs: t.carbs_g }
    : { kcal: 2000, protein: 120, fat: 65, carbs: 230 }; // fallback до онбординга

  return {
    isLoading: entriesQuery.isLoading || targetQuery.isLoading,
    byMeal,
    consumed,
    target,
    waterTargetMl: t?.water_ml ?? 2000,
    addEntry: addEntry.mutateAsync,
    deleteEntry: deleteEntry.mutate,
    refetch: entriesQuery.refetch,
  };
}

/**
 * Экран «План»: две вкладки.
 *  • «День» — таймлайн задач на сегодня с меткой «сейчас», отметка «выполнено»,
 *    добавление/редактирование задач (TaskSheet) → напоминания на телефоне.
 *  • «Привычки» — серии и календарь выполнения за 30 дней.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CATEGORY_ICON, TaskSheet } from '@/components/plan/TaskSheet';
import { HabitHistoryCard } from '@/components/plan/HabitHistoryCard';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useSchedule } from '@/hooks/useSchedule';
import { useHabits } from '@/hooks/useHabits';
import { useHabitHistory } from '@/hooks/useHabitHistory';
import { localDate } from '@/lib/date';
import { repeatLabel, tasksForDay } from '@/lib/schedule';
import { useThemeColors } from '@/theme/tokens';
import type { ScheduleTask } from '@/types/database';

type Tab = 'day' | 'habits';

export default function PlanScreen() {
  const [tab, setTab] = useState<Tab>('day');
  const today = localDate();

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <View className="px-4 pt-3">
        <Text className="font-extrabold text-h1 text-text">План</Text>
        {/* Переключатель вкладок (segmented control) */}
        <View className="mt-3 flex-row rounded-btn bg-surface p-1">
          {(['day', 'habits'] as Tab[]).map((t) => (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              className={`flex-1 items-center rounded-xl py-2.5 ${tab === t ? 'bg-accent' : ''}`}
            >
              <Text className={`font-bold text-body ${tab === t ? 'text-accent-ink' : 'text-muted'}`}>
                {t === 'day' ? 'День' : 'Привычки'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      {tab === 'day' ? <DayTab date={today} /> : <HabitsTab today={today} />}
    </SafeAreaView>
  );
}

// ─────────────────────────── Вкладка «День» ───────────────────────────

function DayTab({ date }: { date: string }) {
  const c = useThemeColors();
  const { tasks, isDone, toggleDone, saveTask, deleteTask } = useSchedule(date);
  const [editing, setEditing] = useState<ScheduleTask | null>(null);
  const [creating, setCreating] = useState(false);

  const day = tasksForDay(tasks, date);
  const doneCount = day.filter((t) => isDone(t.id)).length;

  const now = new Date();
  const nowHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  // Метка «сейчас» встаёт перед первой задачей, которая ещё впереди
  const nowIndex = day.findIndex((t) => t.time_of_day.slice(0, 5) > nowHM);

  const closeSheet = () => {
    setEditing(null);
    setCreating(false);
  };

  return (
    <>
      <ScrollView contentContainerClassName="px-4 pt-4 pb-32">
        {/* Сводка дня */}
        <View className="mb-4 gap-2">
          <Text className="text-body text-muted">
            Выполнено {doneCount} из {day.length}
          </Text>
          <ProgressBar progress={day.length ? doneCount / day.length : 0} color={c.accentStrong} height={6} />
        </View>

        <View className="rounded-card bg-surface px-4 py-2">
          {day.length === 0 && <Text className="py-4 text-body text-muted">На сегодня задач нет — добавь первую 👇</Text>}
          {day.map((t, i) => (
            <React.Fragment key={t.id}>
              {i === nowIndex && <NowMarker time={nowHM} color={c.accentStrong} />}
              <TaskRow
                task={t}
                done={isDone(t.id)}
                last={i === day.length - 1}
                onToggle={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  toggleDone(t.id);
                }}
                onPress={() => setEditing(t)}
              />
            </React.Fragment>
          ))}
          {nowIndex === -1 && day.length > 0 && <NowMarker time={nowHM} color={c.accentStrong} />}
        </View>

        <Pressable onPress={() => setCreating(true)} className="mt-4 items-center rounded-btn bg-accent py-4 active:opacity-70">
          <Text className="font-bold text-title text-accent-ink">+ Добавить задачу</Text>
        </Pressable>
      </ScrollView>

      <TaskSheet
        visible={creating || !!editing}
        task={editing}
        onClose={closeSheet}
        onSave={async (draft) => {
          closeSheet();
          await saveTask(draft);
        }}
        onDelete={async (id) => {
          closeSheet();
          await deleteTask(id);
        }}
      />
    </>
  );
}

function TaskRow({ task, done, last, onToggle, onPress }: {
  task: ScheduleTask; done: boolean; last: boolean; onToggle: () => void; onPress: () => void;
}) {
  const remind = task.remind_before_min ? ` · 🔔 за ${task.remind_before_min} мин` : '';
  return (
    <View className={`flex-row items-center py-3 ${last ? '' : 'border-b border-border'}`}>
      <Text className={`w-14 font-bold text-body ${done ? 'text-muted' : 'text-text'}`} style={{ fontVariant: ['tabular-nums'] }}>
        {task.time_of_day.slice(0, 5)}
      </Text>
      <Pressable onPress={onPress} className="flex-1 flex-row items-center active:opacity-60" accessibilityLabel={`Изменить: ${task.title}`}>
        <Text className="mr-2 text-title">{CATEGORY_ICON[task.category] ?? '📌'}</Text>
        <View className="flex-1">
          <Text className={`font-semibold text-body ${done ? 'text-muted line-through' : 'text-text'}`}>{task.title}</Text>
          <Text className="text-caption text-muted">{repeatLabel(task.days_of_week)}{remind}</Text>
        </View>
      </Pressable>
      {/* Чекбокс */}
      <Pressable
        onPress={onToggle}
        hitSlop={8}
        accessibilityLabel={`${done ? 'Снять отметку' : 'Отметить'}: ${task.title}`}
        className={`h-7 w-7 items-center justify-center rounded-full border-2 ${done ? 'border-accent bg-accent' : 'border-border'}`}
      >
        {done && <Text className="font-bold text-caption text-accent-ink">✓</Text>}
      </Pressable>
    </View>
  );
}

function NowMarker({ time, color }: { time: string; color: string }) {
  return (
    <View className="flex-row items-center py-1.5">
      <Text className="w-14 font-bold text-caption" style={{ color }}>{time}</Text>
      <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
      <View className="h-0.5 flex-1" style={{ backgroundColor: color }} />
      <Text className="ml-2 font-bold text-caption" style={{ color }}>сейчас</Text>
    </View>
  );
}

// ─────────────────────────── Вкладка «Привычки» ───────────────────────────

function HabitsTab({ today }: { today: string }) {
  const { habits } = useHabits(today);
  const history = useHabitHistory(today);

  return (
    <ScrollView contentContainerClassName="px-4 pt-4 pb-32 gap-3">
      {habits.map((h) => (
        <HabitHistoryCard key={h.id} habit={h} values={history[h.id] ?? {}} today={today} />
      ))}
      {/* Легенда */}
      <View className="flex-row items-center justify-center gap-4 pt-1">
        <Legend cls="bg-accent" label="выполнено" />
        <Legend cls="bg-accent/35" label="частично" />
        <Legend cls="bg-surface-2" label="пропуск" />
      </View>
    </ScrollView>
  );
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View className={`h-3 w-3 rounded ${cls}`} />
      <Text className="text-caption text-muted">{label}</Text>
    </View>
  );
}

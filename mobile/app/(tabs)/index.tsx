/**
 * Экран «Сегодня» — главный дашборд.
 *
 * Порядок блоков = порядок важности:
 *  1. шапка: приветствие, серия 🔥, уровень (мотивация с первого взгляда);
 *  2. кольца КБЖУ «сколько осталось» (тап → дневник);
 *  3. вода (самое частое действие — 1 тап);
 *  4. привычки;
 *  5. «Дальше по плану» — ближайшие задачи;
 *  6. совет дня.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MacroRings } from '@/components/diary/MacroRings';
import { WaterCard } from '@/components/today/WaterCard';
import { HabitTile } from '@/components/today/HabitTile';
import { NumberSheet } from '@/components/ui/NumberSheet';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useDiary } from '@/hooks/useDiary';
import { useHabits } from '@/hooks/useHabits';
import { useToday } from '@/hooks/useToday';
import { localDate } from '@/lib/supabase';
import { dailyTip } from '@/lib/tips';
import { useThemeColors } from '@/theme/tokens';
import type { HabitWithValue } from '@/types/database';

const TASK_ICONS: Record<string, string> = { meal: '🍽', workout: '🏋️', water: '💧', vitamins: '💊', sleep: '🌙', other: '📌' };
const PRESETS: Record<string, number[]> = { steps: [5000, 8000, 10000, 12000], sleep: [6, 7, 7.5, 8, 9] };

/** CSS capitalize сделал бы «Вторник, 1 Декабря» — нужна заглавной только первая буква */
function capitalizeFirst(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function greeting(h: number) {
  if (h < 5) return 'Доброй ночи';
  if (h < 12) return 'Доброе утро';
  if (h < 18) return 'Добрый день';
  return 'Добрый вечер';
}

export default function TodayScreen() {
  const router = useRouter();
  const c = useThemeColors();
  const date = localDate();
  const now = new Date();

  const diary = useDiary(date);
  const { habits, setValue } = useHabits(date);
  const { streak, level, upcoming } = useToday(date);
  const [editing, setEditing] = useState<HabitWithValue | null>(null);

  const water = habits.find((h) => h.kind === 'water');
  const others = habits.filter((h) => h.kind !== 'water');
  const entriesCount = Object.values(diary.byMeal).reduce((s, l) => s + l.length, 0);

  const tip = dailyTip({
    hour: now.getHours(),
    consumed: diary.consumed,
    target: diary.target,
    entriesCount,
    waterMl: water?.value ?? 0,
    waterTargetMl: diary.waterTargetMl,
  });

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView contentContainerClassName="px-4 pb-32 gap-3">
        {/* Шапка */}
        <View className="flex-row items-start justify-between pb-1 pt-3">
          <View className="flex-1">
            <Text className="font-extrabold text-h1 text-text">{greeting(now.getHours())} 👋</Text>
            <Text className="text-body text-muted">{capitalizeFirst(now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }))}</Text>
          </View>
          <View className="items-end gap-1.5">
            <View className="flex-row items-center rounded-full bg-surface px-3 py-1.5">
              <Text className="font-bold text-body text-text">🔥 {streak}</Text>
            </View>
            <Text className="text-caption text-muted">Ур. {level.level}</Text>
          </View>
        </View>

        {/* Прогресс уровня */}
        <View className="gap-1">
          <ProgressBar progress={level.progress} color={c.accentStrong} height={4} />
          <Text className="text-caption text-muted">До уровня {level.level + 1}: {level.toNext} XP</Text>
        </View>

        <Pressable onPress={() => router.navigate('/diary')} accessibilityLabel="Открыть дневник">
          <MacroRings consumed={diary.consumed} target={diary.target} />
        </Pressable>

        {water && <WaterCard valueMl={water.value} targetMl={diary.waterTargetMl} onChange={(ml) => setValue(water.id, ml)} />}

        {/* Привычки */}
        <Text className="mt-2 font-bold text-title text-text">Привычки</Text>
        <View className="flex-row gap-3">
          {others.map((h) => (
            <HabitTile key={h.id} habit={h} onToggle={(v) => setValue(h.id, v)} onEdit={() => setEditing(h)} />
          ))}
        </View>

        {/* Дальше по плану */}
        <View className="mt-2 flex-row items-center justify-between">
          <Text className="font-bold text-title text-text">Дальше по плану</Text>
          <Pressable hitSlop={10} onPress={() => router.navigate('/plan')}>
            <Text className="font-semibold text-body text-accent-strong">Весь день</Text>
          </Pressable>
        </View>
        <View className="rounded-card bg-surface px-4 py-1">
          {upcoming.length === 0 ? (
            <Text className="py-3 text-body text-muted">На сегодня всё 🎉</Text>
          ) : (
            upcoming.map((t, i) => (
              <View key={t.id} className={`flex-row items-center py-3 ${i > 0 ? 'border-t border-border' : ''}`}>
                <Text className="w-14 font-bold text-body text-text" style={{ fontVariant: ['tabular-nums'] }}>
                  {t.time_of_day.slice(0, 5)}
                </Text>
                <Text className="mr-2 text-body">{TASK_ICONS[t.category] ?? '📌'}</Text>
                <Text className="flex-1 text-body text-text">{t.title}</Text>
              </View>
            ))
          )}
        </View>

        {/* Совет дня */}
        <View className="mt-2 flex-row gap-3 rounded-card border border-accent/40 bg-accent/10 p-4">
          <Text className="text-h2">{tip.icon}</Text>
          <View className="flex-1">
            <Text className="font-bold text-caption uppercase text-accent-strong">Совет дня</Text>
            <Text className="mt-1 text-body text-text">{tip.text}</Text>
          </View>
        </View>
      </ScrollView>

      <NumberSheet
        visible={!!editing}
        title={editing ? `${editing.title} сегодня` : ''}
        unit={editing?.unit ?? ''}
        initial={editing?.value ?? 0}
        presets={editing ? PRESETS[editing.kind] : []}
        onClose={() => setEditing(null)}
        onSave={(v) => {
          if (editing) setValue(editing.id, v);
          setEditing(null);
        }}
      />
    </SafeAreaView>
  );
}

/**
 * HabitHistoryCard — серия и «тепловая карта» привычки за 30 дней.
 *
 * Клетка = день: лайм — выполнено, бледный лайм — частично,
 * серая — пропуск. Сегодня обведено. Наглядно показывает паттерны
 * («по выходным вода проседает») лучше любых цифр.
 */
import React from 'react';
import { Text, View } from 'react-native';
import { completionRate, habitStreak, lastNDates } from '@/lib/habits';
import type { Habit } from '@/types/database';

const ICONS: Record<string, string> = { vitamins: '💊', steps: '👣', sleep: '🌙', water: '💧' };

interface Props {
  habit: Habit;
  values: Record<string, number>; // дата → значение
  today: string;
}

export function HabitHistoryCard({ habit, values, today }: Props) {
  const dates = lastNDates(today, 30);
  const target = habit.target_value;
  const streak = habitStreak(values, target, today);
  const rate = Math.round(completionRate(values, target, dates) * 100);

  return (
    <View className="rounded-card bg-surface p-4">
      <View className="flex-row items-center">
        <Text className="mr-2 text-h2">{ICONS[habit.kind] ?? '⭐'}</Text>
        <View className="flex-1">
          <Text className="font-bold text-title text-text">{habit.title}</Text>
          <Text className="text-caption text-muted">
            Цель: {target.toLocaleString('ru-RU')} {habit.unit} · {rate}% дней за месяц
          </Text>
        </View>
        <View className="items-center rounded-full bg-surface-2 px-3 py-1.5">
          <Text className="font-bold text-body text-text">🔥 {streak}</Text>
        </View>
      </View>

      {/* Календарь: 30 клеток, старые слева → сегодня справа внизу */}
      <View className="mt-3 flex-row flex-wrap gap-1">
        {dates.map((d) => {
          const v = values[d] ?? 0;
          const cls = v >= target ? 'bg-accent' : v > 0 ? 'bg-accent/35' : 'bg-surface-2';
          return (
            <View
              key={d}
              accessibilityLabel={`${d}: ${v}`}
              className={`h-[18px] w-[18px] rounded ${cls} ${d === today ? 'border-2 border-text' : ''}`}
            />
          );
        })}
      </View>
    </View>
  );
}

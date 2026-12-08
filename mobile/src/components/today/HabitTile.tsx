/**
 * HabitTile — плитка привычки на главном экране.
 *
 * Два типа поведения:
 *  • «галочка» (target = 1, например витамины): тап переключает 0 ↔ 1;
 *  • «значение» (шаги, сон): тап открывает ввод числа (onEdit).
 * Выполненная привычка подсвечивается акцентом.
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useThemeColors } from '@/theme/tokens';
import type { HabitWithValue } from '@/types/database';

const ICONS: Record<string, string> = { vitamins: '💊', steps: '👣', sleep: '🌙', water: '💧' };

export function isToggleHabit(h: HabitWithValue) {
  return h.target_value === 1;
}

interface Props {
  habit: HabitWithValue;
  onToggle: (value: number) => void;
  onEdit: () => void;
}

export function HabitTile({ habit, onToggle, onEdit }: Props) {
  const c = useThemeColors();
  const done = habit.value >= habit.target_value;
  const toggle = isToggleHabit(habit);

  function press() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (toggle) onToggle(done ? 0 : 1);
    else onEdit();
  }

  return (
    <Pressable
      onPress={press}
      accessibilityLabel={`${habit.title}: ${habit.value} из ${habit.target_value}`}
      className={`flex-1 rounded-card p-4 active:opacity-70 ${done ? 'bg-accent' : 'bg-surface'}`}
    >
      <View className="flex-row items-center justify-between">
        <Text className="text-h2">{ICONS[habit.kind] ?? '⭐'}</Text>
        {done && <Text className="font-bold text-body text-accent-ink">✓</Text>}
      </View>
      <Text className={`mt-2 font-bold text-body ${done ? 'text-accent-ink' : 'text-text'}`}>{habit.title}</Text>
      <Text className={`text-caption ${done ? 'text-accent-ink' : 'text-muted'}`} style={{ fontVariant: ['tabular-nums'] }}>
        {toggle
          ? done ? 'Принято' : 'Отметить'
          : // короткие единицы («ч», «мл») показываем, длинные («шаги») — нет: плитка узкая
            `${habit.value.toLocaleString('ru-RU')} / ${habit.target_value.toLocaleString('ru-RU')}${habit.unit && habit.unit.length <= 3 ? ` ${habit.unit}` : ''}`}
      </Text>
      {!toggle && (
        <View className="mt-2">
          <ProgressBar progress={habit.value / habit.target_value} color={done ? c.accentInk : c.accentStrong} height={5} />
        </View>
      )}
    </Pressable>
  );
}

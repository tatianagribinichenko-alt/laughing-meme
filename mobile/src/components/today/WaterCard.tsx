/**
 * WaterCard — трекер воды: «+250 мл» в один тап (самое частое действие дня),
 * «−» — отменить ошибочный тап. Стаканы-индикаторы дают наглядность:
 * 9 стаканов понятнее, чем «2.25 л».
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { macroColors } from '@/theme/tokens';

const GLASS_ML = 250;

interface Props {
  valueMl: number;
  targetMl: number;
  onChange: (ml: number) => void;
}

export function WaterCard({ valueMl, targetMl, onChange }: Props) {
  const glassesTotal = Math.ceil(targetMl / GLASS_ML);
  const glassesDone = Math.floor(valueMl / GLASS_ML);
  const done = valueMl >= targetMl;

  function add(delta: number) {
    const next = Math.max(0, valueMl + delta);
    if (next === valueMl) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Достигли нормы именно сейчас — «праздничная» вибрация
    if (valueMl < targetMl && next >= targetMl) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onChange(next);
  }

  return (
    <View className="rounded-card bg-surface p-5">
      <View className="flex-row items-center justify-between">
        <View>
          <Text className="font-bold text-title text-text">💧 Вода {done ? '· норма ✓' : ''}</Text>
          <Text className="text-body text-muted" style={{ fontVariant: ['tabular-nums'] }}>
            {fmtL(valueMl)} из {fmtL(targetMl)} л
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Pressable
            accessibilityLabel="Убрать стакан"
            onPress={() => add(-GLASS_ML)}
            className="h-10 w-10 items-center justify-center rounded-full bg-surface-2 active:opacity-70"
          >
            <Text className="font-bold text-h2 text-text">−</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Добавить стакан воды"
            onPress={() => add(GLASS_ML)}
            className="h-10 flex-row items-center justify-center rounded-full px-4 active:opacity-70"
            style={{ backgroundColor: macroColors.water }}
          >
            <Text className="font-bold text-body text-accent-ink">+250 мл</Text>
          </Pressable>
        </View>
      </View>

      <View className="mt-4">
        <ProgressBar progress={valueMl / targetMl} color={macroColors.water} />
      </View>

      {/* Стаканы: заполненные / пустые */}
      <View className="mt-3 flex-row flex-wrap gap-1.5">
        {Array.from({ length: glassesTotal }, (_, i) => (
          <View
            key={i}
            className="h-5 w-4 rounded-b-md rounded-t-sm"
            style={{ backgroundColor: i < glassesDone ? macroColors.water : 'transparent', borderWidth: 1.5, borderColor: macroColors.water }}
          />
        ))}
      </View>
    </View>
  );
}

function fmtL(ml: number) {
  return (ml / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
}

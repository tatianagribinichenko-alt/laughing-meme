/**
 * MacroRings — шапка главного экрана / дневника:
 *  большое кольцо калорий («осталось N ккал») + три малых кольца Б/Ж/У.
 *
 * UX-решение: показываем «ОСТАЛОСЬ», а не «съедено» — это мотивирует
 * и сразу отвечает на вопрос «сколько ещё можно».
 */
import React from 'react';
import { Text, View } from 'react-native';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { macroColors } from '@/theme/tokens';
import { progress, type Macros } from '@/lib/nutrition';

interface Props {
  consumed: Macros;
  target: Macros;
  burnedKcal?: number; // калории из тренировок прибавляем к лимиту
}

export function MacroRings({ consumed, target, burnedKcal = 0 }: Props) {
  const kcalLimit = target.kcal + burnedKcal;
  const left = Math.round(kcalLimit - consumed.kcal);

  return (
    <View className="rounded-card bg-surface p-5">
      <View className="flex-row items-center justify-between">
        {/* Большое кольцо калорий */}
        <ProgressRing
          progress={progress(consumed.kcal, kcalLimit)}
          size={156}
          strokeWidth={16}
          color={macroColors.kcal}
        >
          <Text className="font-extrabold text-h1 text-text" style={{ fontVariant: ['tabular-nums'] }}>
            {Math.abs(left)}
          </Text>
          <Text className="text-caption text-muted">{left >= 0 ? 'ккал осталось' : 'ккал сверх'}</Text>
        </ProgressRing>

        {/* Сводка справа */}
        <View className="ml-4 flex-1 gap-3">
          <Stat label="Цель" value={target.kcal} />
          <Stat label="Съедено" value={Math.round(consumed.kcal)} />
          {burnedKcal > 0 && <Stat label="Сожжено" value={burnedKcal} prefix="+" />}
        </View>
      </View>

      {/* Малые кольца макросов */}
      <View className="mt-5 flex-row justify-between">
        <MacroMini label="Белки" value={consumed.protein} goal={target.protein} color={macroColors.protein} />
        <MacroMini label="Жиры" value={consumed.fat} goal={target.fat} color={macroColors.fat} />
        <MacroMini label="Углеводы" value={consumed.carbs} goal={target.carbs} color={macroColors.carbs} />
      </View>
    </View>
  );
}

function Stat({ label, value, prefix = '' }: { label: string; value: number; prefix?: string }) {
  return (
    <View>
      <Text className="text-caption text-muted">{label}</Text>
      <Text className="font-bold text-title text-text" style={{ fontVariant: ['tabular-nums'] }}>
        {prefix}
        {value} ккал
      </Text>
    </View>
  );
}

function MacroMini({ label, value, goal, color }: { label: string; value: number; goal: number; color: string }) {
  return (
    <View className="items-center">
      <ProgressRing progress={progress(value, goal)} size={72} strokeWidth={8} color={color}>
        <Text className="font-bold text-body text-text">{Math.round(value)}</Text>
      </ProgressRing>
      <Text className="mt-1.5 text-caption text-muted">
        {label} · {goal} г
      </Text>
    </View>
  );
}

/**
 * MealSection — карточка одного приёма пищи в дневнике
 * (Завтрак / Обед / Ужин / Перекус).
 *
 * Состоит из: заголовок + сумма ккал/БЖУ, список FoodItemRow,
 * кнопка «+» (открывает шторку выбора способа: поиск / фото / штрих-код).
 * Свайп влево по строке — удаление (react-native-gesture-handler).
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import * as Haptics from 'expo-haptics';
import { sumMacros } from '@/lib/nutrition';
import type { MealEntry, MealType } from '@/types/database';

export const MEAL_LABELS: Record<MealType, { title: string; emoji: string }> = {
  breakfast: { title: 'Завтрак', emoji: '☀️' },
  lunch: { title: 'Обед', emoji: '🥗' },
  dinner: { title: 'Ужин', emoji: '🌙' },
  snack: { title: 'Перекус', emoji: '🍎' },
};

interface Props {
  meal: MealType;
  entries: MealEntry[];
  onAdd: (meal: MealType) => void;
  onPressEntry: (entry: MealEntry) => void;
  onDeleteEntry: (entry: MealEntry) => void;
}

export function MealSection({ meal, entries, onAdd, onPressEntry, onDeleteEntry }: Props) {
  const total = sumMacros(entries);
  const { title, emoji } = MEAL_LABELS[meal];

  return (
    <View className="mb-3 rounded-card bg-surface p-4">
      {/* Заголовок */}
      <View className="flex-row items-center">
        <Text className="mr-2 text-h2">{emoji}</Text>
        <View className="flex-1">
          <Text className="font-bold text-title text-text">{title}</Text>
          <Text className="text-caption text-muted">
            {entries.length
              ? `${Math.round(total.kcal)} ккал · Б ${Math.round(total.protein)} · Ж ${Math.round(total.fat)} · У ${Math.round(total.carbs)}`
              : 'Пока пусто'}
          </Text>
        </View>
        <Pressable
          accessibilityLabel={`Добавить в ${title}`}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onAdd(meal);
          }}
          className="h-10 w-10 items-center justify-center rounded-full bg-accent active:opacity-70"
        >
          <Text className="font-bold text-h2 text-accent-ink">+</Text>
        </Pressable>
      </View>

      {/* Список продуктов */}
      {entries.length > 0 && (
        <View className="mt-3 border-t border-border pt-1">
          {entries.map((e) => (
            <FoodItemRow
              key={e.id}
              entry={e}
              onPress={() => onPressEntry(e)}
              onDelete={() => onDeleteEntry(e)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

/** Строка продукта. Иконка источника подсказывает, откуда запись (фото/штрих-код). */
export function FoodItemRow({
  entry,
  onPress,
  onDelete,
}: {
  entry: MealEntry;
  onPress: () => void;
  onDelete: () => void;
}) {
  const sourceIcon = entry.source === 'photo' ? '📷' : entry.source === 'barcode' ? '▦' : '';

  return (
    <Swipeable
      renderRightActions={() => (
        <Pressable onPress={onDelete} className="my-1 justify-center rounded-btn bg-danger px-5">
          <Text className="font-semibold text-white">Удалить</Text>
        </Pressable>
      )}
    >
      <Pressable onPress={onPress} className="flex-row items-center bg-surface py-2.5 active:opacity-60">
        <View className="flex-1 pr-3">
          <Text numberOfLines={1} className="font-semibold text-body text-text">
            {sourceIcon ? `${sourceIcon} ` : ''}
            {entry.name_snapshot}
          </Text>
          <Text className="text-caption text-muted">
            {Math.round(entry.grams)} г · Б {entry.protein} · Ж {entry.fat} · У {entry.carbs}
          </Text>
        </View>
        <Text className="font-bold text-body text-text" style={{ fontVariant: ['tabular-nums'] }}>
          {Math.round(entry.kcal)}
        </Text>
      </Pressable>
    </Swipeable>
  );
}

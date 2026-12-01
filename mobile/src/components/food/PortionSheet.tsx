/**
 * PortionSheet — шторка снизу «сколько граммов?».
 *
 * Открывается при выборе продукта (из поиска, по штрих-коду, из «частых»).
 * Пользователь вводит граммы вручную или жмёт готовую порцию («1 шт = 55 г»),
 * КБЖУ пересчитывается на лету через macrosForGrams().
 *
 * Компонент «глупый»: ничего не сохраняет сам, а отдаёт граммы через onConfirm —
 * так его можно переиспользовать для рецептов и штрих-кода.
 */
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { macrosForGrams } from '@/lib/nutrition';
import type { Food } from '@/types/database';

interface Props {
  food: Food | null; // null = шторка закрыта
  onClose: () => void;
  onConfirm: (food: Food, grams: number) => void;
}

const QUICK_GRAMS = [50, 100, 150, 200, 250];

export function PortionSheet({ food, onClose, onConfirm }: Props) {
  const [text, setText] = useState('100');

  // При открытии нового продукта — стартуем с его первой порции (или 100 г)
  useEffect(() => {
    if (food) setText(String(food.servings?.[0]?.grams ?? 100));
  }, [food]);

  if (!food) return null;

  const grams = Number(text.replace(',', '.')) || 0;
  const m = macrosForGrams(food, grams);
  const valid = grams > 0 && grams <= 3000;

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      {/* Затемнение фона; тап по нему закрывает шторку */}
      <Pressable className="flex-1 bg-black/40" onPress={onClose} accessibilityLabel="Закрыть" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View className="rounded-t-[28px] bg-surface px-5 pb-8 pt-3">
          <View className="mb-4 h-1.5 w-10 self-center rounded-full bg-surface-2" />

          <Text className="font-bold text-h2 text-text">{food.name}</Text>
          <Text className="mt-1 text-caption text-muted">
            На 100 г: {food.kcal} ккал · Б {food.protein} · Ж {food.fat} · У {food.carbs}
          </Text>

          {/* Ввод граммов */}
          <View className="mt-5 flex-row items-end gap-2">
            <TextInput
              value={text}
              onChangeText={setText}
              keyboardType="decimal-pad"
              selectTextOnFocus
              accessibilityLabel="Вес в граммах"
              className="min-w-[110px] border-b-2 border-accent font-extrabold text-display text-text"
            />
            <Text className="mb-2 text-h2 text-muted">г</Text>
          </View>

          {/* Быстрые порции: сначала «человеческие» (1 шт), потом граммы */}
          <View className="mt-4 flex-row flex-wrap gap-2">
            {food.servings?.map((s) => (
              <Chip key={s.label} label={`${s.label} · ${s.grams} г`} active={grams === s.grams} onPress={() => setText(String(s.grams))} />
            ))}
            {QUICK_GRAMS.map((g) => (
              <Chip key={g} label={`${g} г`} active={grams === g} onPress={() => setText(String(g))} />
            ))}
          </View>

          {/* Живой расчёт КБЖУ порции */}
          <View className="mt-5 flex-row justify-between rounded-btn bg-surface-2 px-4 py-3">
            <Cell label="ккал" value={Math.round(m.kcal)} />
            <Cell label="белки" value={m.protein} color="text-protein" />
            <Cell label="жиры" value={m.fat} color="text-fat" />
            <Cell label="углев." value={m.carbs} color="text-carbs" />
          </View>

          <Pressable
            disabled={!valid}
            onPress={() => onConfirm(food, grams)}
            className={`mt-5 items-center rounded-btn bg-accent py-4 active:opacity-70 ${valid ? '' : 'opacity-40'}`}
          >
            <Text className="font-bold text-title text-accent-ink">Добавить · {Math.round(m.kcal)} ккал</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className={`rounded-full px-3.5 py-2 ${active ? 'bg-accent' : 'bg-surface-2'}`}>
      <Text className={`font-semibold text-caption ${active ? 'text-accent-ink' : 'text-text'}`}>{label}</Text>
    </Pressable>
  );
}

function Cell({ label, value, color = 'text-text' }: { label: string; value: number; color?: string }) {
  return (
    <View className="items-center">
      <Text className={`font-bold text-title ${color}`} style={{ fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text className="text-caption text-muted">{label}</Text>
    </View>
  );
}

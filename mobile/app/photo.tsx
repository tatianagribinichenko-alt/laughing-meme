/**
 * Экран «Фото-анализ» (модальный).
 *
 * UX-поток:
 *  1. Камера / галерея → превью.
 *  2. Опциональная подсказка («овсянка на молоке 2.5%») — сильно повышает точность.
 *  3. «Анализ…» со скелетоном (5–10 с).
 *  4. Список компонентов: каждый можно поправить по граммам (КБЖУ пересчитывается
 *     пропорционально) или удалить. Низкая уверенность ИИ подсвечивается.
 *  5. «Добавить в дневник» → пишем каждую позицию как meal_entry (source='photo').
 */
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { analyzeFoodPhoto, QuotaExceededError } from '@/services/ai';
import { useDiary } from '@/hooks/useDiary';
import { localDate } from '@/lib/supabase';
import { sumMacros } from '@/lib/nutrition';
import type { MealType, PhotoAnalysis, PhotoAnalysisItem } from '@/types/database';

/** Масштабируем КБЖУ позиции при изменении граммов */
function rescale(item: PhotoAnalysisItem, grams: number): PhotoAnalysisItem {
  const k = item.grams > 0 ? grams / item.grams : 0;
  const r = (v: number) => Math.round(v * k * 10) / 10;
  return { ...item, grams, kcal: Math.round(item.kcal * k), protein: r(item.protein), fat: r(item.fat), carbs: r(item.carbs) };
}

export default function PhotoScreen() {
  const router = useRouter();
  const { meal = 'lunch', date = localDate() } = useLocalSearchParams<{ meal?: MealType; date?: string }>();
  const { addEntry } = useDiary(date);

  const [uri, setUri] = useState<string | null>(null);
  const [hint, setHint] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PhotoAnalysis | null>(null);
  const [items, setItems] = useState<PhotoAnalysisItem[]>([]);

  async function pick(fromCamera: boolean) {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8 };
    const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled) {
      setUri(res.assets[0].uri);
      setResult(null);
    }
  }

  async function analyze() {
    if (!uri) return;
    setLoading(true);
    try {
      const r = await analyzeFoodPhoto(uri, hint || undefined);
      if (!r.is_food) Alert.alert('Еда не найдена', 'Попробуй сфотографировать блюдо сверху при хорошем свете.');
      setResult(r);
      setItems(r.items);
    } catch (e) {
      if (e instanceof QuotaExceededError) router.push('/paywall');
      else Alert.alert('Ошибка', 'Не удалось распознать фото. Попробуй ещё раз.');
    } finally {
      setLoading(false);
    }
  }

  async function save() {
    for (const it of items) {
      await addEntry({
        date, meal, name_snapshot: it.name, grams: it.grams,
        kcal: it.kcal, protein: it.protein, fat: it.fat, carbs: it.carbs,
        source: 'photo', photo_id: result?.photo_id ?? null, food_id: null, recipe_id: null,
      });
    }
    router.back();
  }

  const total = sumMacros(items);

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView contentContainerClassName="p-4 gap-4 pb-32">
        <Text className="font-extrabold text-h1 text-text">Фото блюда</Text>

        {uri ? (
          <Image source={{ uri }} className="aspect-square w-full rounded-card" />
        ) : (
          <View className="aspect-square w-full items-center justify-center rounded-card border-2 border-dashed border-border">
            <Text className="text-body text-muted">Сфотографируй тарелку сверху</Text>
          </View>
        )}

        <View className="flex-row gap-3">
          <Btn label="📷 Камера" onPress={() => pick(true)} />
          <Btn label="🖼 Галерея" onPress={() => pick(false)} />
        </View>

        {uri && !result && (
          <>
            <TextInput
              value={hint}
              onChangeText={setHint}
              placeholder="Подсказка: «гречка с котлетой, без масла»"
              className="rounded-btn bg-surface px-4 py-3.5 text-body text-text"
              placeholderTextColor="#9A9D94"
            />
            <Btn label={loading ? 'Анализирую…' : 'Распознать'} primary disabled={loading} onPress={analyze} />
            {loading && <ActivityIndicator />}
          </>
        )}

        {result?.is_food && (
          <View className="gap-2 rounded-card bg-surface p-4">
            <Text className="font-bold text-title text-text">{result.dish_name}</Text>
            {!!result.notes && <Text className="text-caption text-muted">💡 {result.notes}</Text>}

            {items.map((it, idx) => (
              <View key={idx} className="flex-row items-center border-t border-border py-2.5">
                <View className="flex-1">
                  <Text className="font-semibold text-body text-text">
                    {it.name} {it.confidence < 0.6 && <Text className="text-fat">· проверь</Text>}
                  </Text>
                  <Text className="text-caption text-muted">
                    {it.kcal} ккал · Б {it.protein} · Ж {it.fat} · У {it.carbs}
                  </Text>
                </View>
                {/* Редактирование граммовки */}
                <TextInput
                  keyboardType="numeric"
                  defaultValue={String(it.grams)}
                  onEndEditing={(e) => {
                    const g = Number(e.nativeEvent.text.replace(',', '.'));
                    if (g > 0) setItems((prev) => prev.map((p, i) => (i === idx ? rescale(p, g) : p)));
                  }}
                  className="w-16 rounded-lg bg-surface-2 px-2 py-1.5 text-center text-body text-text"
                />
                <Text className="ml-1 text-caption text-muted">г</Text>
                <Pressable hitSlop={10} className="ml-3" onPress={() => setItems((p) => p.filter((_, i) => i !== idx))}>
                  <Text className="text-danger">✕</Text>
                </Pressable>
              </View>
            ))}

            <Text className="mt-2 font-bold text-title text-text">
              Итого: {Math.round(total.kcal)} ккал · Б {total.protein} · Ж {total.fat} · У {total.carbs}
            </Text>
            <Btn label="Добавить в дневник" primary onPress={save} disabled={!items.length} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Btn({ label, onPress, primary, disabled }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`flex-1 items-center rounded-btn py-4 active:opacity-70 ${primary ? 'bg-accent' : 'bg-surface'} ${disabled ? 'opacity-50' : ''}`}
    >
      <Text className={`font-bold text-body ${primary ? 'text-accent-ink' : 'text-text'}`}>{label}</Text>
    </Pressable>
  );
}

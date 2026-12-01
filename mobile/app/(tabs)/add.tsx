/**
 * Экран «Добавить еду».
 *
 * Сценарий «добавить за 10 секунд»:
 *  1. приём пищи уже выбран (из дневника или по времени суток);
 *  2. до ввода — список частых продуктов (обычно едим одно и то же);
 *  3. ввод → поиск с задержкой 250 мс (не дёргаем базу на каждую букву);
 *  4. тап по продукту → шторка граммов → «Добавить»;
 *  5. остаёмся на экране и можем добавить ещё; «Готово» — в дневник.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Camera, ScanBarcode, Search } from 'lucide-react-native';
import { PortionSheet } from '@/components/food/PortionSheet';
import { MEAL_LABELS } from '@/components/diary/MealSection';
import { useDiary } from '@/hooks/useDiary';
import { localDate } from '@/lib/supabase';
import { macrosForGrams } from '@/lib/nutrition';
import { getFrequentFoods, searchFoods } from '@/services/foodSearch';
import { useThemeColors } from '@/theme/tokens';
import type { Food, MealType } from '@/types/database';

const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

/** Приём пищи по времени: открыл в 13:00 — скорее всего, это обед */
function mealByTime(d = new Date()): MealType {
  const h = d.getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  if (h < 21) return 'dinner';
  return 'snack';
}

/** Значение, которое обновляется только после паузы в вводе */
function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function AddFoodScreen() {
  const router = useRouter();
  const c = useThemeColors();
  const params = useLocalSearchParams<{ meal?: MealType; date?: string }>();
  const date = params.date ?? localDate();
  const [meal, setMeal] = useState<MealType>(params.meal ?? mealByTime());
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Food | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const { addEntry } = useDiary(date);

  // Пришли из дневника с другим приёмом пищи — переключаемся
  useEffect(() => {
    if (params.meal) setMeal(params.meal);
  }, [params.meal]);

  const q = useDebounced(query.trim(), 250);
  const searching = q.length >= 2;

  const frequent = useQuery({ queryKey: ['foods', 'frequent'], queryFn: () => getFrequentFoods() });
  const results = useQuery({
    queryKey: ['foods', 'search', q],
    queryFn: () => searchFoods(q),
    enabled: searching,
  });

  const list = searching ? results.data ?? [] : frequent.data ?? [];
  const loading = searching ? results.isFetching : frequent.isLoading;

  async function handleConfirm(food: Food, grams: number) {
    const m = macrosForGrams(food, grams);
    setSelected(null);
    await addEntry({
      date, meal, food_id: food.id || null, recipe_id: null, photo_id: null,
      name_snapshot: food.name, grams, ...m, source: searching ? 'search' : 'manual',
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setBanner(`✓ ${food.name} · ${Math.round(m.kcal)} ккал → ${MEAL_LABELS[meal].title}`);
    setQuery('');
  }

  // Плашка «Добавлено» исчезает через 3 с
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 3000);
    return () => clearTimeout(t);
  }, [banner]);

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <View className="flex-1 px-4">
        {/* Заголовок */}
        <View className="flex-row items-center justify-between py-3">
          <Text className="font-extrabold text-h1 text-text">Добавить еду</Text>
          <Pressable hitSlop={10} onPress={() => router.navigate('/diary')}>
            <Text className="font-bold text-body text-accent-strong">Готово</Text>
          </Pressable>
        </View>

        {/* Выбор приёма пищи */}
        <View className="flex-row gap-2">
          {MEALS.map((m) => (
            <Pressable
              key={m}
              onPress={() => setMeal(m)}
              className={`flex-1 items-center rounded-btn py-2.5 ${meal === m ? 'bg-accent' : 'bg-surface'}`}
            >
              <Text className={`font-semibold text-caption ${meal === m ? 'text-accent-ink' : 'text-text'}`}>
                {MEAL_LABELS[m].emoji} {MEAL_LABELS[m].title}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Поиск */}
        <View className="mt-3 flex-row items-center rounded-btn bg-surface px-4">
          <Search color={c.textMuted} size={20} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Поиск: гречка, творог, борщ…"
            placeholderTextColor={c.textMuted}
            returnKeyType="search"
            accessibilityLabel="Поиск продукта"
            className="flex-1 px-3 py-3.5 text-body text-text"
          />
          {!!query && (
            <Pressable hitSlop={10} onPress={() => setQuery('')}>
              <Text className="text-muted">✕</Text>
            </Pressable>
          )}
        </View>

        {/* Быстрые способы: фото и штрих-код */}
        <View className="mt-3 flex-row gap-3">
          <QuickAction
            icon={<Camera color={c.text} size={20} />}
            label="Фото блюда"
            onPress={() => router.push({ pathname: '/photo', params: { meal, date } })}
          />
          <QuickAction
            icon={<ScanBarcode color={c.text} size={20} />}
            label="Штрих-код"
            onPress={() => setBanner('Сканер штрих-кода появится на следующем этапе')}
          />
        </View>

        {banner && (
          <View className="mt-3 rounded-btn bg-accent/20 px-4 py-3">
            <Text className="font-semibold text-body text-text">{banner}</Text>
          </View>
        )}

        {/* Список: частые или результаты поиска */}
        <Text className="mb-1 mt-5 font-bold text-caption uppercase text-muted">
          {searching ? 'Результаты' : 'Часто добавляете'}
        </Text>
        {loading && <ActivityIndicator className="mt-4" />}
        <FlatList
          data={list}
          keyExtractor={(f) => f.id}
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="pb-32"
          renderItem={({ item }) => <FoodRow food={item} onPress={() => setSelected(item)} />}
          ListEmptyComponent={
            !loading && searching ? (
              <View className="mt-6 items-center gap-3">
                <Text className="text-body text-muted">Не нашли «{q}»</Text>
                <Pressable
                  onPress={() => router.push({ pathname: '/photo', params: { meal, date } })}
                  className="rounded-btn bg-surface px-5 py-3"
                >
                  <Text className="font-semibold text-body text-text">📷 Распознать по фото</Text>
                </Pressable>
              </View>
            ) : undefined
          }
        />
      </View>

      <PortionSheet food={selected} onClose={() => setSelected(null)} onConfirm={handleConfirm} />
    </SafeAreaView>
  );
}

function QuickAction({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="flex-1 flex-row items-center gap-2 rounded-btn bg-surface px-4 py-3 active:opacity-70">
      {icon}
      <Text className="font-semibold text-body text-text">{label}</Text>
    </Pressable>
  );
}

/** Строка продукта: название, порция по умолчанию и КБЖУ на 100 г */
function FoodRow({ food, onPress }: { food: Food; onPress: () => void }) {
  const serving = food.servings?.[0];
  return (
    <Pressable onPress={onPress} className="flex-row items-center border-b border-border py-3 active:opacity-60">
      <View className="flex-1 pr-3">
        <Text numberOfLines={1} className="font-semibold text-body text-text">
          {food.name}
          {food.brand ? <Text className="text-muted"> · {food.brand}</Text> : null}
        </Text>
        <Text className="text-caption text-muted">
          100 г: Б {food.protein} · Ж {food.fat} · У {food.carbs}
          {serving ? `  ·  ${serving.label} = ${serving.grams} г` : ''}
        </Text>
      </View>
      <Text className="font-bold text-body text-text" style={{ fontVariant: ['tabular-nums'] }}>
        {food.kcal}
      </Text>
      <Text className="ml-1 text-caption text-muted">ккал</Text>
    </Pressable>
  );
}

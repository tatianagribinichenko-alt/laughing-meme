/**
 * Экран «Дневник питания».
 * Сверху — переключатель дат, затем кольца КБЖУ, затем 4 приёма пищи.
 */
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MacroRings } from '@/components/diary/MacroRings';
import { MealSection } from '@/components/diary/MealSection';
import { useDiary } from '@/hooks/useDiary';
import { localDate } from '@/lib/supabase';
import type { MealType } from '@/types/database';

const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function shiftDate(date: string, days: number) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

function formatDate(date: string) {
  const today = localDate();
  if (date === today) return 'Сегодня';
  if (date === shiftDate(today, -1)) return 'Вчера';
  return new Date(`${date}T12:00:00`).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
}

export default function DiaryScreen() {
  const [date, setDate] = useState(localDate());
  const router = useRouter();
  const { isLoading, byMeal, consumed, target, deleteEntry } = useDiary(date);
  const isToday = date === localDate();

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      {/* Переключатель дат */}
      <View className="flex-row items-center justify-between px-5 py-3">
        <Pressable hitSlop={12} onPress={() => setDate(shiftDate(date, -1))}>
          <Text className="text-h2 text-text">‹</Text>
        </Pressable>
        <Text className="font-bold text-title capitalize text-text">{formatDate(date)}</Text>
        <Pressable hitSlop={12} disabled={isToday} onPress={() => setDate(shiftDate(date, 1))}>
          <Text className={`text-h2 ${isToday ? 'text-border' : 'text-text'}`}>›</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <ActivityIndicator className="mt-20" />
      ) : (
        <ScrollView contentContainerClassName="px-4 pb-32 gap-3">
          <MacroRings consumed={consumed} target={target} />
          <View>
            {MEALS.map((meal) => (
              <MealSection
                key={meal}
                meal={meal}
                entries={byMeal[meal]}
                onAdd={(m) => router.push({ pathname: '/(tabs)/add', params: { meal: m, date } })}
                onPressEntry={(e) => router.push({ pathname: '/entry/[id]', params: { id: e.id } })}
                onDeleteEntry={(e) => deleteEntry(e.id)}
              />
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

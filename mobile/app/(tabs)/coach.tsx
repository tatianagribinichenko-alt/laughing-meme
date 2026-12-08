/**
 * Экран «ИИ-коуч» — чат.
 *
 * UX:
 *  • быстрые подсказки над полем ввода — пользователю не нужно придумывать вопрос;
 *  • ответы с карточками (сводка дня, рецепт с кнопкой «В дневник»);
 *  • «печатает…» пока ждём ответ; счётчик бесплатных сообщений.
 */
import React, { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowUp } from 'lucide-react-native';
import { MessageBubble, TypingIndicator } from '@/components/coach/MessageBubble';
import { FREE_CHAT_LIMIT, useCoach } from '@/hooks/useCoach';
import { useDiary } from '@/hooks/useDiary';
import { localDate } from '@/lib/date';
import { mealByTime } from '@/lib/meals';
import { useThemeColors } from '@/theme/tokens';
import type { CoachRecipe } from '@/lib/coachDemo';

const QUICK = ['Сколько мне осталось?', 'Что съесть на ужин?', 'Почему вес стоит?', 'Запиши 200 г творога'];

export default function CoachScreen() {
  const router = useRouter();
  const c = useThemeColors();
  const { messages, sending, remaining, send } = useCoach();
  const { addEntry } = useDiary(localDate());
  const [text, setText] = useState('');
  const list = useRef<FlatList>(null);

  // Новое сообщение — прокручиваем вниз
  useEffect(() => {
    const t = setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [messages.length, sending]);

  const canSend = text.trim().length > 0 && !sending;

  function submit(value = text) {
    const v = value.trim();
    if (!v || sending) return;
    setText('');
    send(v);
  }

  async function addRecipe(r: CoachRecipe) {
    await addEntry({
      date: localDate(), meal: mealByTime(), food_id: null, recipe_id: null, photo_id: null,
      name_snapshot: r.title, grams: r.servingGrams, ...r.per_serving, source: 'recipe',
    });
  }

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={84}>
        {/* Шапка */}
        <View className="flex-row items-center justify-between px-4 pb-2 pt-3">
          <View>
            <Text className="font-extrabold text-h1 text-text">ИИ-коуч ✨</Text>
            <Text className="text-caption text-muted">Питание, тренировки, мотивация</Text>
          </View>
          {remaining !== null && (
            <View className={`rounded-full px-3 py-1.5 ${remaining <= 2 ? 'bg-danger/15' : 'bg-surface'}`}>
              <Text className={`font-semibold text-caption ${remaining <= 2 ? 'text-danger' : 'text-muted'}`}>
                {remaining} из {FREE_CHAT_LIMIT} сегодня
              </Text>
            </View>
          )}
        </View>

        <FlatList
          ref={list}
          className="flex-1"
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerClassName="px-4 pt-2 pb-4"
          renderItem={({ item }) => <MessageBubble msg={item} onAddRecipe={addRecipe} onPaywall={() => router.push('/paywall')} />}
          ListFooterComponent={sending ? <TypingIndicator /> : undefined}
        />

        {/* Быстрые подсказки: фиксированная высота, чтобы список сообщений их не сжимал */}
        <View className="h-12 shrink-0">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="items-center gap-2 px-4">
          {QUICK.map((q) => (
            <Pressable key={q} onPress={() => submit(q)} disabled={sending} className="rounded-full border border-border bg-surface px-3.5 py-2 active:opacity-70">
              <Text className="font-semibold text-caption text-text">{q}</Text>
            </Pressable>
          ))}
        </ScrollView>
        </View>

        {/* Поле ввода */}
        <View className="flex-row items-end gap-2 border-t border-border bg-bg px-4 pb-3 pt-2">
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Спроси о питании или напиши «запиши…»"
            placeholderTextColor={c.textMuted}
            multiline
            maxLength={2000}
            accessibilityLabel="Сообщение коучу"
            onSubmitEditing={() => submit()}
            blurOnSubmit
            className="max-h-28 flex-1 rounded-[20px] bg-surface px-4 py-3 text-body text-text"
          />
          <Pressable
            onPress={() => submit()}
            disabled={!canSend}
            accessibilityLabel="Отправить"
            className={`h-11 w-11 items-center justify-center rounded-full ${canSend ? 'bg-accent' : 'bg-surface-2'}`}
          >
            <ArrowUp color={canSend ? c.accentInk : c.textMuted} size={22} strokeWidth={2.5} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

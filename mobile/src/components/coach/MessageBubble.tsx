/**
 * MessageBubble — сообщение в чате с коучем.
 * Пользователь — справа (лайм), коуч — слева (карточка).
 * К ответу коуча могут прилагаться: карточка дня, карточка рецепта,
 * плашка «Добавлено в дневник», кнопка Pro (лимит исчерпан).
 */
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { macroColors } from '@/theme/tokens';
import { progress } from '@/lib/nutrition';
import type { ChatMsg, CoachRecipe } from '@/lib/coachDemo';

interface Props {
  msg: ChatMsg;
  onAddRecipe: (r: CoachRecipe) => void;
  onPaywall: () => void;
}

export function MessageBubble({ msg, onAddRecipe, onPaywall }: Props) {
  if (msg.role === 'user') {
    return (
      <View className="mb-2 max-w-[82%] self-end rounded-[20px] rounded-br-md bg-accent px-4 py-3">
        <Text className="text-body text-accent-ink">{msg.text}</Text>
      </View>
    );
  }

  return (
    <View className="mb-3 max-w-[90%] self-start">
      <View className="rounded-[20px] rounded-bl-md bg-surface px-4 py-3">
        <Text className="text-body text-text">{msg.text}</Text>
      </View>

      {msg.logged && (
        <View className="mt-1.5 self-start rounded-full bg-success/15 px-3 py-1">
          <Text className="font-semibold text-caption text-success">✓ Добавлено в дневник</Text>
        </View>
      )}
      {msg.card?.type === 'day' && <DayCard consumed={msg.card.consumed} target={msg.card.target} />}
      {msg.card?.type === 'recipe' && <RecipeCard recipe={msg.card.recipe} onAdd={onAddRecipe} />}
      {msg.paywall && (
        <Pressable onPress={onPaywall} className="mt-2 self-start rounded-btn bg-accent px-4 py-2.5 active:opacity-70">
          <Text className="font-bold text-body text-accent-ink">Попробовать Pro</Text>
        </Pressable>
      )}
    </View>
  );
}

function DayCard({ consumed, target }: { consumed: { kcal: number; protein: number; fat: number; carbs: number }; target: typeof consumed }) {
  const items = [
    { label: 'ккал', v: consumed.kcal, t: target.kcal, color: macroColors.kcal },
    { label: 'Б', v: consumed.protein, t: target.protein, color: macroColors.protein },
    { label: 'Ж', v: consumed.fat, t: target.fat, color: macroColors.fat },
    { label: 'У', v: consumed.carbs, t: target.carbs, color: macroColors.carbs },
  ];
  return (
    <View className="mt-2 flex-row justify-between rounded-card bg-surface px-3 py-3">
      {items.map((i) => (
        <View key={i.label} className="items-center px-1">
          <ProgressRing progress={progress(i.v, i.t)} size={52} strokeWidth={6} color={i.color}>
            <Text className="font-bold text-caption text-text">{Math.round(i.v)}</Text>
          </ProgressRing>
          <Text className="mt-1 text-caption text-muted">{i.label} · {i.t}</Text>
        </View>
      ))}
    </View>
  );
}

function RecipeCard({ recipe, onAdd }: { recipe: CoachRecipe; onAdd: (r: CoachRecipe) => void }) {
  const [added, setAdded] = useState(false);
  const m = recipe.per_serving;
  return (
    <View className="mt-2 rounded-card bg-surface p-4">
      <Text className="font-bold text-title text-text">🍳 {recipe.title}</Text>
      <Text className="mt-0.5 text-caption text-muted">⏱ {recipe.minutes} мин · порция {recipe.servingGrams} г</Text>
      <Text className="mt-2 font-bold text-body text-text">
        {m.kcal} ккал · <Text className="text-protein">Б {m.protein}</Text> · <Text className="text-fat">Ж {m.fat}</Text> ·{' '}
        <Text className="text-carbs">У {m.carbs}</Text>
      </Text>
      <View className="mt-2 gap-0.5">
        {recipe.ingredients.map((i) => (
          <Text key={i} className="text-caption text-muted">• {i}</Text>
        ))}
      </View>
      <Pressable
        disabled={added}
        onPress={() => {
          setAdded(true);
          onAdd(recipe);
        }}
        className={`mt-3 items-center rounded-btn py-3 active:opacity-70 ${added ? 'bg-surface-2' : 'bg-accent'}`}
      >
        <Text className={`font-bold text-body ${added ? 'text-muted' : 'text-accent-ink'}`}>{added ? '✓ В дневнике' : 'В дневник'}</Text>
      </Pressable>
    </View>
  );
}

/** «Печатает…»: три точки мигают по очереди */
export function TypingIndicator() {
  return (
    <View className="mb-3 flex-row gap-1.5 self-start rounded-[20px] rounded-bl-md bg-surface px-4 py-4" accessibilityLabel="Коуч печатает">
      {[0, 1, 2].map((i) => (
        <Dot key={i} delay={i * 150} />
      ))}
    </View>
  );
}

function Dot({ delay }: { delay: number }) {
  const o = useSharedValue(0.3);
  useEffect(() => {
    o.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 300 }), withTiming(0.3, { duration: 300 })), -1));
  }, [delay, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={style} className="h-2 w-2 rounded-full bg-muted" />;
}

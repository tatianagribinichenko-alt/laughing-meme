/**
 * Онбординг — пошаговая анкета (1 вопрос = 1 экран, прогресс-бар сверху).
 * Финал: показываем рассчитанную норму + прогноз даты достижения цели
 * («-8 кг к 15 марта») — это главный «вау-момент» и мотиватор.
 *
 * Шаги: пол → возраст → рост → вес → цель → желаемый вес/темп →
 *       активность → аллергии/предпочтения → результат.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { DEMO, demoState } from '@/lib/demo';
import { onboardedStore } from '@/lib/session';
import {
  calcTargets, estimateWeeksToGoal,
  type ActivityLevel, type Goal, type Sex, type UserParams,
} from '@/lib/nutrition';

const ACTIVITY: { v: ActivityLevel; t: string; d: string }[] = [
  { v: 'sedentary', t: 'Минимальная', d: 'Офис, < 5 000 шагов' },
  { v: 'light', t: 'Лёгкая', d: '1–3 тренировки в неделю' },
  { v: 'moderate', t: 'Средняя', d: '3–5 тренировок' },
  { v: 'active', t: 'Высокая', d: '6–7 тренировок' },
  { v: 'very_active', t: 'Очень высокая', d: 'Физическая работа + спорт' },
];
const ALLERGENS = ['Орехи', 'Лактоза', 'Глютен', 'Яйца', 'Рыба', 'Морепродукты', 'Соя'];
const DIETS = ['Вегетарианство', 'Веганство', 'Без свинины', 'Мало сахара', 'Халяль'];

type Form = {
  sex?: Sex; age?: number; heightCm?: number; weightKg?: number;
  goal?: Goal; targetKg?: number; weeklyRateKg: number; activity?: ActivityLevel;
  allergies: string[]; diets: string[];
};

export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [f, setF] = useState<Form>({ weeklyRateKg: 0.5, allergies: [], diets: [] });
  const set = (patch: Partial<Form>) => setF((p) => ({ ...p, ...patch }));

  const params: UserParams | null =
    f.sex && f.age && f.heightCm && f.weightKg && f.goal && f.activity
      ? { sex: f.sex, age: f.age, heightCm: f.heightCm, weightKg: f.weightKg, goal: f.goal, activity: f.activity, weeklyRateKg: f.weeklyRateKg }
      : null;
  const targets = useMemo(() => (params ? calcTargets(params) : null), [JSON.stringify(params)]);

  const steps: { title: string; valid: boolean; body: React.ReactNode }[] = [
    {
      title: 'Твой пол', valid: !!f.sex,
      body: <Choice options={[['female', 'Женский'], ['male', 'Мужской']]} value={f.sex} onChange={(v) => set({ sex: v as Sex })} />,
    },
    { title: 'Сколько тебе лет?', valid: !!f.age && f.age >= 14, body: <Num value={f.age} unit="лет" onChange={(age) => set({ age })} /> },
    { title: 'Твой рост', valid: !!f.heightCm, body: <Num value={f.heightCm} unit="см" onChange={(heightCm) => set({ heightCm })} /> },
    { title: 'Текущий вес', valid: !!f.weightKg, body: <Num value={f.weightKg} unit="кг" decimal onChange={(weightKg) => set({ weightKg })} /> },
    {
      title: 'Какая цель?', valid: !!f.goal,
      body: <Choice options={[['lose', 'Похудеть'], ['maintain', 'Держать форму'], ['gain', 'Набрать массу']]} value={f.goal} onChange={(v) => set({ goal: v as Goal })} />,
    },
    {
      title: f.goal === 'maintain' ? 'Желаемый вес (необязательно)' : 'Желаемый вес и темп',
      valid: true,
      body: (
        <View className="gap-4">
          <Num value={f.targetKg} unit="кг" decimal onChange={(targetKg) => set({ targetKg })} />
          {f.goal !== 'maintain' && (
            <Choice
              options={[['0.25', '0.25 кг/нед · мягко'], ['0.5', '0.5 кг/нед · оптимально'], ['0.75', '0.75 кг/нед · быстро']]}
              value={String(f.weeklyRateKg)}
              onChange={(v) => set({ weeklyRateKg: Number(v) })}
            />
          )}
        </View>
      ),
    },
    {
      title: 'Уровень активности', valid: !!f.activity,
      body: <Choice options={ACTIVITY.map((a) => [a.v, `${a.t}\n${a.d}`])} value={f.activity} onChange={(v) => set({ activity: v as ActivityLevel })} />,
    },
    {
      title: 'Аллергии и предпочтения', valid: true,
      body: (
        <View className="gap-4">
          <Chips items={ALLERGENS} selected={f.allergies} onToggle={(allergies) => set({ allergies })} />
          <Chips items={DIETS} selected={f.diets} onToggle={(diets) => set({ diets })} />
        </View>
      ),
    },
    {
      title: 'Твой план готов 🎯', valid: true,
      body: targets && (
        <View className="gap-3 rounded-card bg-surface p-5">
          <Text className="font-extrabold text-display text-text">{targets.kcal}</Text>
          <Text className="text-body text-muted">ккал в день</Text>
          <Text className="text-title text-text">
            Б {targets.protein} г · Ж {targets.fat} г · У {targets.carbs} г · 💧 {targets.waterMl / 1000} л
          </Text>
          {f.targetKg && f.goal === 'lose' && (
            <Text className="text-body text-accent-strong">
              Цель {f.targetKg} кг — примерно через {estimateWeeksToGoal(f.weightKg!, f.targetKg, targets.tdee - targets.kcal)} нед.
            </Text>
          )}
          {targets.clampedToMinimum && (
            <Text className="text-caption text-muted">Норма ограничена безопасным минимумом — быстрее худеть не стоит.</Text>
          )}
        </View>
      ),
    },
  ];

  async function finish() {
    if (!params || !targets) return;
    if (DEMO) {
      demoState.target = { kcal: targets.kcal, protein: targets.protein, fat: targets.fat, carbs: targets.carbs };
      router.replace('/diary');
      return;
    }
    const { data: u } = await supabase.auth.getUser();
    const id = u.user!.id;
    const birth = new Date();
    birth.setFullYear(birth.getFullYear() - params.age);
    await supabase.from('profiles').update({
      sex: params.sex, birth_date: birth.toISOString().slice(0, 10), height_cm: params.heightCm,
      start_weight_kg: params.weightKg, target_weight_kg: f.targetKg ?? null, activity: params.activity,
      goal: params.goal, weekly_rate_kg: params.weeklyRateKg,
      allergies: f.allergies, diet_prefs: f.diets, onboarded_at: new Date().toISOString(),
    }).eq('id', id);
    await supabase.from('nutrition_targets').upsert({
      user_id: id, kcal: targets.kcal, protein_g: targets.protein, fat_g: targets.fat,
      carbs_g: targets.carbs, water_ml: targets.waterMl, bmr: targets.bmr, tdee: targets.tdee,
    }, { onConflict: 'user_id,valid_from' }); // повторный онбординг в тот же день — обновить норму
    await supabase.from('weight_logs').upsert({ user_id: id, weight_kg: params.weightKg }, { onConflict: 'user_id,date' });
    onboardedStore.update(() => true); // сообщаем layout, что онбординг пройден
    router.replace('/(tabs)');
  }

  const s = steps[step];
  const last = step === steps.length - 1;

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <View className="flex-1 px-5">
      {/* Прогресс-бар */}
      <View className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <View className="h-full bg-accent" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
      </View>
      <ScrollView contentContainerClassName="py-8 gap-6">
        <Text className="font-extrabold text-h1 text-text">{s.title}</Text>
        {s.body}
      </ScrollView>
      <View className="flex-row gap-3 pb-4">
        {step > 0 && (
          <Pressable onPress={() => setStep(step - 1)} className="rounded-btn bg-surface px-6 py-4">
            <Text className="font-bold text-body text-text">Назад</Text>
          </Pressable>
        )}
        <Pressable
          disabled={!s.valid}
          onPress={() => (last ? finish() : setStep(step + 1))}
          className={`flex-1 items-center rounded-btn bg-accent py-4 ${s.valid ? '' : 'opacity-40'}`}
        >
          <Text className="font-bold text-body text-accent-ink">{last ? 'Начать' : 'Далее'}</Text>
        </Pressable>
      </View>
      </View>
    </SafeAreaView>
  );
}

// ─────────── Мелкие переиспользуемые контролы ───────────

function Choice({ options, value, onChange }: { options: string[][]; value?: string; onChange: (v: string) => void }) {
  return (
    <View className="gap-3">
      {options.map(([v, label]) => (
        <Pressable
          key={v}
          onPress={() => onChange(v)}
          className={`rounded-btn border-2 px-5 py-4 ${value === v ? 'border-accent bg-accent/15' : 'border-transparent bg-surface'}`}
        >
          <Text className="font-semibold text-title text-text">{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Num({ value, unit, onChange, decimal }: { value?: number; unit: string; onChange: (n: number) => void; decimal?: boolean }) {
  return (
    <View className="flex-row items-end gap-2">
      <TextInput
        autoFocus
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        defaultValue={value ? String(value) : ''}
        onChangeText={(t) => onChange(Number(t.replace(',', '.')))}
        className="min-w-[120px] border-b-2 border-accent font-extrabold text-display text-text"
      />
      <Text className="mb-2 text-h2 text-muted">{unit}</Text>
    </View>
  );
}

function Chips({ items, selected, onToggle }: { items: string[]; selected: string[]; onToggle: (v: string[]) => void }) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {items.map((it) => {
        const on = selected.includes(it);
        return (
          <Pressable
            key={it}
            onPress={() => onToggle(on ? selected.filter((x) => x !== it) : [...selected, it])}
            className={`rounded-full px-4 py-2.5 ${on ? 'bg-accent' : 'bg-surface'}`}
          >
            <Text className={`font-semibold text-body ${on ? 'text-accent-ink' : 'text-text'}`}>{it}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

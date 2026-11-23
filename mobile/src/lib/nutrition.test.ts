/// <reference types="node" />
/**
 * Тесты расчёта КБЖУ. Запуск: `npx tsx --test src/lib/nutrition.test.ts`
 * (встроенный test runner Node.js, без Jest).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcBMR, calcTargets, calcRecipe, macrosForGrams } from './nutrition';

const woman = {
  sex: 'female' as const,
  age: 30,
  heightCm: 165,
  weightKg: 70,
  activity: 'light' as const,
  goal: 'lose' as const,
  weeklyRateKg: 0.5,
};

test('BMR по Миффлину: женщина 30 лет, 165 см, 70 кг = 1420 ккал', () => {
  // 10*70 + 6.25*165 - 5*30 - 161 = 700 + 1031.25 - 150 - 161 = 1420.25
  assert.equal(Math.round(calcBMR(woman)), 1420);
});

test('похудение: дефицит ограничен 25% TDEE, калории сходятся с БЖУ', () => {
  const t = calcTargets(woman);
  assert.equal(t.tdee, 1953); // 1420.25 * 1.375
  // желаемый дефицит 0.5 кг/нед = 550 ккал > лимита 25% (488) → 1953 - 488
  assert.equal(t.kcal, 1465);
  const fromMacros = t.protein * 4 + t.fat * 9 + t.carbs * 4;
  assert.ok(Math.abs(fromMacros - t.kcal) < 15, `БЖУ даёт ${fromMacros} ккал`);
  assert.equal(t.protein, 140); // 2 г/кг
});

test('не опускаемся ниже безопасного минимума', () => {
  const t = calcTargets({ ...woman, heightCm: 150, weightKg: 48, age: 60, activity: 'sedentary', weeklyRateKg: 1 });
  assert.equal(t.kcal, 1200);
  assert.equal(t.clampedToMinimum, true);
  assert.ok(t.carbs >= 50);
});

test('при ожирении белок считается от «нормального» веса', () => {
  const t = calcTargets({ ...woman, weightKg: 120 }); // ИМТ 44
  assert.ok(t.protein < 150, `белок ${t.protein} г — слишком много`);
});

test('рецепт: гречка с курицей, учёт веса готового блюда', () => {
  const buckwheat = { kcal: 343, protein: 12.6, fat: 3.3, carbs: 62.1 };
  const chicken = { kcal: 113, protein: 23.6, fat: 1.9, carbs: 0.4 };
  const r = calcRecipe(
    [
      { food: buckwheat, grams: 200 },
      { food: chicken, grams: 400 },
    ],
    4,
    1000, // готовое блюдо весит 1 кг
  );
  assert.equal(r.total.kcal, 1138);
  assert.equal(r.perServing.kcal, 284.5);
  assert.equal(r.per100g.kcal, 113.8);
  assert.equal(r.servingWeightG, 250);
});

test('порция 150 г', () => {
  assert.deepEqual(macrosForGrams({ kcal: 100, protein: 10, fat: 5, carbs: 3 }, 150), {
    kcal: 150, protein: 15, fat: 7.5, carbs: 4.5,
  });
});

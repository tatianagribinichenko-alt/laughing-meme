/// <reference types="node" />
/** Тесты демо-коуча: разбор команд, поиск продукта, выбор ответа. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoReply, findFood, parseLogCommand, pickRecipe } from './coachDemo';
import type { Food } from '@/types/database';

const food = (id: string, name: string, kcal: number, protein = 10): Food =>
  ({ id, name, brand: null, barcode: null, kcal, protein, fat: 5, carbs: 3, is_dish: false });
const FOODS = [food('1', 'Творог 5%', 121, 17.2), food('2', 'Гречка отварная', 110, 4.2), food('3', 'Яйцо куриное', 157, 12.7)];

const ctx = {
  foods: FOODS,
  consumed: { kcal: 975, protein: 98, fat: 31, carbs: 73 },
  target: { kcal: 1465, protein: 140, fat: 57, carbs: 98 },
  now: new Date(2026, 11, 1, 13, 0), // обед
};

test('команда: «запиши 200 г творога на обед»', () => {
  assert.deepEqual(parseLogCommand('Запиши 200 г творога на обед'), { grams: 200, query: 'творога', meal: 'lunch' });
});

test('команда: обратный порядок и «гр»', () => {
  assert.deepEqual(parseLogCommand('добавь гречку 150 гр'), { grams: 150, query: 'гречку', meal: undefined });
});

test('команда: без веса или без глагола — не команда', () => {
  assert.equal(parseLogCommand('запиши творог'), null);
  assert.equal(parseLogCommand('я съела 200 г творога'), null);
});

test('поиск продукта по падежу', () => {
  assert.equal(findFood('творога', FOODS)?.id, '1');
  assert.equal(findFood('гречку', FOODS)?.id, '2');
  assert.equal(findFood('яйца', FOODS)?.id, '3');
  assert.equal(findFood('ананас', FOODS), null);
});

test('ответ: запись еды считает калории и остаток', () => {
  const r = demoReply('Запиши 200 г творога', ctx);
  assert.equal(r.log?.food.id, '1');
  assert.equal(r.log?.meal, 'lunch'); // по времени 13:00
  assert.equal(r.log?.macros.kcal, 242);
  assert.match(r.text, /До нормы осталось 248 ккал/);
});

test('ответ: «сколько осталось» → карточка дня', () => {
  const r = demoReply('Сколько мне осталось?', ctx);
  assert.equal(r.card?.type, 'day');
  assert.match(r.text, /Осталось 490 ккал/);
});

test('ответ: «что съесть на ужин» → рецепт в пределах остатка', () => {
  const r = demoReply('Что съесть на ужин?', ctx);
  assert.equal(r.card?.type, 'recipe');
  if (r.card?.type === 'recipe') assert.ok(r.card.recipe.per_serving.kcal <= 490 * 1.1);
});

test('выбор рецепта: из подходящих — самый белковый', () => {
  assert.equal(pickRecipe(450).title, 'Курица с овощами в духовке');
  assert.equal(pickRecipe(100).title, 'Творожная запеканка без сахара'); // ничего не влезает → самый лёгкий
});

/// <reference types="node" />
/** Тесты логики главного экрана: совет дня, ближайшие задачи, серии и уровни. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyTip, type DayContext } from './tips';
import { upcomingTasks } from './schedule';
import { levelFromXp, registerDay } from './gamification';

const base: DayContext = {
  hour: 12,
  consumed: { kcal: 800, protein: 60, fat: 30, carbs: 80 },
  target: { kcal: 1465, protein: 140, fat: 57, carbs: 98 },
  entriesCount: 3,
  waterMl: 1500,
  waterTargetMl: 2000,
};

test('совет: перебор калорий важнее всего остального', () => {
  const t = dailyTip({ ...base, consumed: { ...base.consumed, kcal: 1700 }, waterMl: 0, hour: 20 });
  assert.equal(t.icon, '🧘');
  assert.match(t.text, /\+235 ккал/);
});

test('совет: пустой дневник после 10 утра', () => {
  assert.equal(dailyTip({ ...base, entriesCount: 0, consumed: { kcal: 0, protein: 0, fat: 0, carbs: 0 } }).icon, '📝');
});

test('совет: вода отстаёт после 14:00', () => {
  const t = dailyTip({ ...base, hour: 15, waterMl: 750 });
  assert.equal(t.icon, '💧');
  assert.match(t.text, /0,75 из 2 л/);
});

test('совет: мало белка к вечеру', () => {
  const t = dailyTip({ ...base, hour: 17 });
  assert.equal(t.icon, '🥚');
  assert.match(t.text, /Добери ~80 г/);
});

test('совет: всё по плану', () => {
  assert.equal(dailyTip(base).icon, '✨');
});

test('расписание: только будущие задачи сегодняшнего дня недели', () => {
  const all = [1, 2, 3, 4, 5, 6, 7];
  const tasks = [
    { id: 'a', title: 'Обед', category: 'meal', time_of_day: '13:00', days_of_week: all, one_off_date: null },
    { id: 'b', title: 'Утро', category: 'meal', time_of_day: '08:00', days_of_week: all, one_off_date: null },
    { id: 'c', title: 'Тренировка', category: 'workout', time_of_day: '18:30:00', days_of_week: [1, 3, 5], one_off_date: null },
    { id: 'd', title: 'Врач', category: 'other', time_of_day: '15:00', days_of_week: [], one_off_date: '2026-12-01' },
  ];
  const tuesdayNoon = new Date(2026, 11, 1, 12, 0); // 1 декабря 2026 — вторник
  assert.deepEqual(upcomingTasks(tasks, tuesdayNoon, '2026-12-01').map((t) => t.id), ['a', 'd']);
  const mondayNoon = new Date(2026, 10, 30, 12, 0);
  assert.deepEqual(upcomingTasks(tasks, mondayNoon, '2026-11-30').map((t) => t.id), ['a', 'c']);
});

test('серия: +1 на следующий день, заморозка спасает один пропуск', () => {
  const s0 = { current: 5, longest: 5, lastDate: '2026-12-01', freezesLeft: 1 };
  assert.equal(registerDay(s0, '2026-12-01').current, 5); // тот же день
  assert.equal(registerDay(s0, '2026-12-02').current, 6);
  const frozen = registerDay(s0, '2026-12-03'); // пропущен 1 день
  assert.equal(frozen.current, 6);
  assert.equal(frozen.freezesLeft, 0);
  assert.equal(registerDay({ ...s0, freezesLeft: 0 }, '2026-12-03').current, 1); // серия сброшена
});

test('уровни: 640 XP — 4-й уровень', () => {
  const l = levelFromXp(640); // пороги: ур.4 = 520 XP, ур.5 = 800 XP
  assert.equal(l.level, 4);
  assert.equal(l.toNext, 160);
});

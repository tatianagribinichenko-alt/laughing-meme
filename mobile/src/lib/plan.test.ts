/// <reference types="node" />
/** Тесты логики экрана «План»: время, задачи дня, серии привычек. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTime, repeatLabel, tasksForDay } from './schedule';
import { completionRate, habitStreak, lastNDates } from './habits';
import { shiftDate } from './date';

test('время: нормализация и проверка', () => {
  assert.equal(normalizeTime('8:30'), '08:30');
  assert.equal(normalizeTime('23.59'), '23:59');
  assert.equal(normalizeTime('24:00'), null);
  assert.equal(normalizeTime('12:60'), null);
  assert.equal(normalizeTime('обед'), null);
});

test('повтор: человеческие подписи', () => {
  assert.equal(repeatLabel([1, 2, 3, 4, 5, 6, 7]), 'каждый день');
  assert.equal(repeatLabel([5, 4, 3, 2, 1]), 'будни');
  assert.equal(repeatLabel([1, 3, 5]), 'Пн, Ср, Пт');
});

test('задачи дня: по дню недели и разовые, сортировка по времени', () => {
  const t = (id: string, time: string, days: number[], one: string | null = null) =>
    ({ id, title: id, category: 'other', time_of_day: time, days_of_week: days, one_off_date: one });
  const tasks = [t('late', '20:00', [2]), t('early', '07:00', [2]), t('mon', '09:00', [1]), t('once', '12:00', [], '2026-12-01')];
  assert.deepEqual(tasksForDay(tasks, '2026-12-01').map((x) => x.id), ['early', 'once', 'late']); // вторник
});

test('даты: сдвиг через границу месяца и года', () => {
  assert.equal(shiftDate('2026-03-01', -1), '2026-02-28');
  assert.equal(shiftDate('2026-12-31', 1), '2027-01-01');
  assert.deepEqual(lastNDates('2026-12-02', 3), ['2026-11-30', '2026-12-01', '2026-12-02']);
});

test('серия привычки: сегодня ещё не выполнена — серия не сгорает', () => {
  const v = { '2026-11-29': 1, '2026-11-30': 1, '2026-12-01': 1 };
  assert.equal(habitStreak(v, 1, '2026-12-01'), 3);
  assert.equal(habitStreak(v, 1, '2026-12-02'), 3); // 2 декабря пока не отмечено
  assert.equal(habitStreak(v, 1, '2026-12-03'), 0); // пропущен целый день
  assert.equal(habitStreak({ '2026-12-01': 1500 }, 2000, '2026-12-01'), 0); // ниже цели
});

test('процент выполнения за период', () => {
  const v = { a: 2000, b: 1000, c: 2500, d: 0 };
  assert.equal(completionRate(v, 2000, ['a', 'b', 'c', 'd']), 0.5);
});

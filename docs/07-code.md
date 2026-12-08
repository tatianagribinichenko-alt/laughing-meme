# 7. Код ключевых модулей — путеводитель

Весь код уже в репозитории. Здесь — что где лежит и как оно работает.

## Расчёт КБЖУ — `mobile/src/lib/nutrition.ts`

| Функция | Что делает |
|---|---|
| `calcBMR(params)` | базовый обмен по Миффлину–Сан Жеору: `10·вес + 6.25·рост − 5·возраст + 5 (муж) / −161 (жен)` |
| `calcTDEE(params)` | BMR × коэффициент активности (1.2 … 1.9) |
| `calcTargets(params)` | **главная**: норма ккал + Б/Ж/У + вода |
| `macrosForGrams(food, g)` | КБЖУ порции из значений на 100 г |
| `sumMacros(list)` | итог за приём/день |
| `calcRecipe(ingr, servings, cookedWeight?)` | КБЖУ рецепта: всего / на порцию / на 100 г готового блюда |
| `estimateWeeksToGoal(...)` | прогноз для экрана «план готов» |

**Логика `calcTargets` по шагам:**
1. TDEE.
2. Похудение: дефицит = темп × 7700 / 7, но **не больше 25% TDEE** и **не ниже 1200/1500 ккал** (жен/муж).
   Набор: профицит ≤ 15%.
3. Белок: 2.0 г/кг при похудении (сохраняем мышцы), 1.6 — иначе. При ИМТ > 30 — от веса, соответствующего ИМТ 25.
4. Жиры: 0.9 г/кг, в коридоре 25–35% калорий.
5. Углеводы — остаток (минимум 50 г).

**Пример:**
```ts
calcTargets({ sex: 'female', age: 30, heightCm: 165, weightKg: 70,
              activity: 'light', goal: 'lose', weeklyRateKg: 0.5 });
// → { bmr: 1420, tdee: 1953, kcal: 1465, protein: 140, fat: 57, carbs: 98, waterMl: 2000, … }
```

Тесты: `mobile/src/lib/nutrition.test.ts` → `cd mobile && npm test`.

## Компоненты дневника

| Файл | Что внутри |
|---|---|
| `components/ui/ProgressRing.tsx` | SVG-кольцо; анимация `strokeDashoffset` через Reanimated на UI-потоке |
| `components/diary/MacroRings.tsx` | большое кольцо «осталось ккал» + 3 малых Б/Ж/У |
| `components/diary/MealSection.tsx` | карточка приёма пищи + `FoodItemRow` со свайпом-удалением |
| `hooks/useDiary.ts` | загрузка записей и нормы, группировка, **оптимистичное** добавление/удаление |
| `app/(tabs)/diary.tsx` | экран: переключатель дат + кольца + 4 приёма |

**Оптимистичное обновление** (в `useDiary`): запись появляется в списке сразу, запрос идёт в фоне; при ошибке список откатывается. Пользователь не видит спиннеров.

## Интеграция ИИ

```
приложение (services/ai.ts)
   │ 1. сжать фото → 2. загрузить в Storage → 3. invoke('analyze-food-photo')
   ▼
Edge Function
   │ getCtx(): проверка JWT, клиент с правами пользователя
   │ consumeQuota(): лимит free-тарифа (429 → paywall)
   │ chatJson(): OpenAI + JSON-схема + повтор при 429/5xx
   │ санитизация чисел
   ▼
JSON → экран фото → пользователь правит граммы → addEntry()
```

| Файл | Роль |
|---|---|
| `supabase/functions/_shared/openai.ts` | клиент OpenAI на `fetch`: structured outputs, tools, ретраи, таймаут 45 с |
| `supabase/functions/_shared/context.ts` | CORS, авторизация, лимиты, сводка профиля для промптов |
| `supabase/functions/_shared/prompts.ts` | все промпты и JSON-схемы |
| `supabase/functions/analyze-food-photo` | фото → компоненты блюда с граммами и КБЖУ |
| `supabase/functions/ai-chat` | чат-коуч с 4 инструментами (function calling) |
| `supabase/functions/generate-recipe` | рецепты под КБЖУ + серверная проверка математики и аллергенов |
| `mobile/src/services/ai.ts` | клиентская обёртка, `QuotaExceededError` |

## Прочее

| Файл | Что |
|---|---|
| `lib/gamification.ts` | серия дней с «заморозкой», XP за действия, кривая уровней |
| `lib/notifications.ts` | ежедневные/недельные напоминания, вода каждые 2 ч, синхронизация с расписанием |
| `services/foodSearch.ts` | поиск по базе (pg_trgm) + штрих-код через Open Food Facts с кэшированием |

## Деплой функций
```bash
npx supabase secrets set OPENAI_API_KEY=sk-... OPENAI_MODEL=gpt-4o
npx supabase functions deploy analyze-food-photo ai-chat generate-recipe
# локально: npx supabase functions serve --env-file supabase/.env
```

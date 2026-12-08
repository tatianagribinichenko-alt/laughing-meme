# 1. Структура проекта

```
laughing-meme/
├── mobile/                          # Expo-приложение
│   ├── app/                         # ЭКРАНЫ (Expo Router: файл = маршрут)
│   │   ├── _layout.tsx              # корень: шрифты, тема, React Query, редиректы auth/онбординг
│   │   ├── (auth)/                  # группа без таб-бара
│   │   │   ├── sign-in.tsx          # ✅ вход и регистрация (почта + пароль)
│   │   │   └── sign-up.tsx
│   │   ├── onboarding/            # не группа: иначе конфликт с (tabs)/index за адрес «/»
│   │   │   └── index.tsx            # ✅ анкета → расчёт нормы → «твой план готов»
│   │   ├── (tabs)/                  # 5 вкладок
│   │   │   ├── _layout.tsx          # ✅ таб-бар
│   │   │   ├── index.tsx            # ✅ «Сегодня»: кольца, вода, привычки, план, совет дня
│   │   │   ├── diary.tsx            # ✅ дневник питания
│   │   │   ├── add.tsx              # ✅ центральная «+»: поиск, частые, граммы (PortionSheet)
│   │   │   ├── coach.tsx            # ✅ ИИ-чат: подсказки, карточки дня и рецепта, запись еды
│   │   │   └── plan.tsx             # ✅ таймлайн дня, задачи с напоминаниями, календарь привычек
│   │   ├── photo.tsx                # ✅ модалка фото-анализа
│   │   ├── barcode.tsx              # сканер штрих-кода (expo-camera)
│   │   ├── food/[id].tsx            # карточка продукта: выбор граммов → в дневник
│   │   ├── entry/[id].tsx           # редактирование записи дневника
│   │   ├── recipes/                 # мои рецепты, конструктор, ИИ-генератор
│   │   ├── progress.tsx             # графики веса/КБЖУ/воды/шагов
│   │   ├── workouts/                # база упражнений, план, сессия
│   │   ├── achievements.tsx
│   │   ├── settings.tsx
│   │   └── paywall.tsx              # Pro-подписка
│   │
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/                  # «атомы» дизайн-системы: Button, Card, Input, Chip,
│   │   │   │   │                    #   Sheet, ProgressRing ✅, ProgressBar, Skeleton, Toast
│   │   │   ├── diary/               # MacroRings ✅, MealSection ✅ (+FoodItemRow), WaterTracker
│   │   │   ├── habits/              # HabitCard, StreakBadge
│   │   │   ├── chat/                # MessageBubble, RecipeCard, QuickReplies
│   │   │   └── charts/              # WeightChart, MacroBarChart (victory-native)
│   │   ├── hooks/                   # useDiary ✅, useProfile, useHabits, useStreak, useWeight
│   │   ├── services/                # общение с внешним миром
│   │   │   ├── ai.ts                # ✅ фото / чат / рецепты → Edge Functions
│   │   │   ├── foodSearch.ts        # ✅ поиск + штрих-код (Open Food Facts)
│   │   │   └── purchases.ts         # RevenueCat
│   │   ├── lib/                     # чистая логика без UI
│   │   │   ├── nutrition.ts         # ✅ Миффлин–Сан Жеор, БЖУ, рецепты (+ тесты)
│   │   │   ├── gamification.ts      # ✅ серии, XP, уровни
│   │   │   ├── notifications.ts     # ✅ локальные напоминания
│   │   │   └── supabase.ts          # ✅ клиент
│   │   ├── store/                   # Zustand: UI-состояние (тема, выбранная дата)
│   │   ├── theme/tokens.ts          # ✅ цвета/отступы/шрифты для JS
│   │   └── types/database.ts        # ✅ типы строк БД
│   ├── global.css                   # ✅ CSS-переменные светлой/тёмной темы
│   ├── tailwind.config.js           # ✅
│   └── app.json, babel/metro/tsconfig
│
├── supabase/
│   ├── migrations/0001_init.sql     # ✅ вся схема + RLS + триггеры
│   ├── seed.sql                     # стартовая база продуктов (~2 000 позиций)
│   └── functions/                   # Edge Functions (Deno)
│       ├── _shared/                 # ✅ openai.ts, prompts.ts, context.ts (auth + лимиты)
│       ├── analyze-food-photo/      # ✅
│       ├── ai-chat/                 # ✅
│       ├── generate-recipe/         # ✅
│       ├── generate-workout/        # v1
│       ├── weekly-insights/         # v1, запускается по cron
│       └── send-push/               # v1, мотивационные push
└── docs/
```

✅ — файл уже реализован в репозитории.

## Почему так

| Решение | Зачем |
|---|---|
| `app/` только экраны, логика в `src/` | экран = «склейка» компонентов и хуков, его легко переделать |
| `lib/` без React | можно тестировать без эмулятора и переиспользовать в Telegram-боте |
| `services/` — единственное место с `fetch`/Supabase | при смене бэкенда правим одну папку |
| Группы `(auth)`, `(tabs)` | скобки не попадают в URL, но дают свой layout |
| `_shared/` в functions | общая авторизация и лимиты — не копируем в каждую функцию |

## Шаблон для других проектов

Эта структура переносится 1-в-1 на другие приложения (тренер, массаж, запись к специалисту):
`lib/` меняется под предметную область, `components/ui` + `theme` + `services/ai.ts` + `_shared/` остаются.

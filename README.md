# FitAI — приложение для похудения и контроля питания с ИИ

React Native (Expo SDK 58) + Supabase + OpenAI GPT-4o.

## Резюме архитектуры

```
┌────────────────────────── Мобильное приложение (Expo) ──────────────────────────┐
│  Expo Router (экраны) → хуки (TanStack Query) → services/* → Supabase JS client │
│  NativeWind (стили) · Reanimated (анимации) · Expo Notifications (локальные)    │
│  lib/nutrition.ts — расчёт КБЖУ ЛОКАЛЬНО (мгновенно, работает офлайн)           │
└───────────────┬──────────────────────────────────────────┬──────────────────────┘
                │ REST (PostgREST) + RLS                   │ supabase.functions.invoke
                ▼                                          ▼
┌───────────────────────────────┐        ┌─────────────────────────────────────────┐
│ Supabase                      │        │ Edge Functions (Deno) — ИИ-шлюз          │
│ • Postgres: профили, дневник, │◄───────│ • analyze-food-photo (GPT-4o vision)     │
│   продукты, привычки, …       │  RLS   │ • ai-chat (function calling)             │
│ • Auth (email, Apple, Google) │        │ • generate-recipe (structured outputs)   │
│ • Storage: фото еды           │        │ • лимиты freemium, ключ OpenAI — секрет  │
└───────────────────────────────┘        └──────────────────┬──────────────────────┘
                                                            ▼
                                                     OpenAI API
```

**Три ключевых решения:**

1. **Supabase вместо своего Express-сервера** — Auth, БД, Storage и серверные функции «из коробки». Для MVP это экономит 3–4 недели. Если позже понадобится свой бэкенд, Postgres переносится как есть.
2. **ИИ только через Edge Functions** — ключ OpenAI никогда не попадает в приложение (его можно вытащить из сборки), а лимиты бесплатного тарифа проверяются на сервере.
3. **Математика КБЖУ — на клиенте, чистыми функциями** (`mobile/src/lib/nutrition.ts`). Мгновенный отклик, работает без интернета, покрыто тестами; ИИ используется только там, где без него никак (фото, рецепты, советы).

## Документация

| # | Раздел | Файл |
|---|--------|------|
| 1 | Структура проекта | [docs/01-structure.md](docs/01-structure.md) |
| 2 | Схема БД | [docs/02-database.md](docs/02-database.md) → SQL: [supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql) |
| 3 | Дизайн-система | [docs/03-design-system.md](docs/03-design-system.md) |
| 4 | План разработки MVP → v1 | [docs/04-roadmap.md](docs/04-roadmap.md) |
| 5 | Ключевые экраны (UI/UX) | [docs/05-screens.md](docs/05-screens.md) |
| 6 | Промпты для ИИ | [docs/06-ai-prompts.md](docs/06-ai-prompts.md) |
| 7 | Код ключевых модулей — путеводитель | [docs/07-code.md](docs/07-code.md) |
| 8 | Монетизация (freemium) | [docs/08-monetization.md](docs/08-monetization.md) |
| 9 | **Подключение бэкенда через браузер** | [docs/09-backend-setup.md](docs/09-backend-setup.md) |

## Быстрый старт

```bash
# 1. Бэкенд (нужен аккаунт supabase.com и Supabase CLI)
npx supabase login
npx supabase link --project-ref <id>
npx supabase db push                                    # применит миграцию
npx supabase secrets set OPENAI_API_KEY=sk-...
npx supabase functions deploy analyze-food-photo ai-chat generate-recipe

# 2. Приложение
cd mobile
cp .env.example .env                                    # вставь URL и anon key
npm install
npm test                                                # тесты расчёта КБЖУ
npx expo start                                          # откроется QR для Expo Go / dev build
```

**Демо без бэкенда** (тестовые данные, в браузере): `cd mobile && npm run demo` → откроется http://localhost:8081, начни с `/onboarding`.

> Expo Notifications и камера полноценно работают только в **development build**
> (`npx expo run:ios` / `run:android` или EAS Build), не в Expo Go.

## Что проверено

- `mobile`: `tsc --noEmit` — 0 ошибок; `npm test` — 6/6 тестов расчёта КБЖУ.
- `supabase/functions`: `deno check` — 0 ошибок.
- `0001_init.sql` прогнан на Postgres (PGlite) с заглушками `auth`/`storage`: таблицы, RLS, триггер нового пользователя, функция лимитов и VIEW работают.
- Не проверено на реальном устройстве и с реальным ключом OpenAI.

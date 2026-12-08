# 9. Подключение бэкенда через браузер (без терминала)

Всё делается в панели Supabase: копируешь готовые файлы из репозитория и вставляешь их в нужные места.
Время: ~20 минут. Понадобится аккаунт GitHub и ключ OpenAI.

> Как скопировать файл с GitHub: открой ссылку → справа над кодом кнопка **Copy raw file** (иконка двух квадратиков).

---

## Шаг 1. Проект
1. https://supabase.com → **Start your project** → войти через GitHub.
2. **New project**: Name `fitai`, **Generate a password** (сохрани его себе), Region **Central EU (Frankfurt)** → **Create new project**.
3. Подожди ~2 минуты, пока проект создастся.

## Шаг 2. База данных (1 вставка)
1. Слева **SQL Editor** → **New query**.
2. Скопируй весь файл [`supabase/setup-all.sql`](https://github.com/tatianagribinichenko-alt/laughing-meme/blob/claude/ai-weight-loss-app-zqb27i/supabase/setup-all.sql) и вставь в редактор.
3. Нажми **Run** (или Ctrl+Enter). Ожидаемый результат: `Success. No rows returned`.
4. Проверка: слева **Table Editor** → таблица `foods` → там 32 продукта.

> Запускать **один раз**. Повторный запуск выдаст ошибку `type "sex_t" already exists` — это значит, что всё уже создано.

## Шаг 3. Вход по почте
1. **Authentication** → **Sign In / Providers** → **Email** — должно быть включено.
2. Для тестов удобно выключить **Confirm email**: тогда регистрация сразу входит в приложение, без письма. Перед публичным запуском включи обратно.

## Шаг 4. Ключ ИИ (секретный) — Gemini бесплатно или OpenAI
Функции сами выбирают провайдера: есть секрет `GEMINI_API_KEY` → Gemini, иначе OpenAI.

**Вариант А — Gemini (бесплатный лимит, карта не нужна):**
1. https://aistudio.google.com/apikey → войти Google-аккаунтом → **Create API key** → скопируй (`AIza...`).
2. В Supabase: **Edge Functions** → **Secrets** → **Add new secret**: Name `GEMINI_API_KEY`, Value — ключ → **Save**.

**Вариант Б — OpenAI (платно, ~$5 на тесты):**
1. https://platform.openai.com/api-keys → **Create new secret key** (`sk-...`), пополнить Billing.
2. Секрет `OPENAI_API_KEY` (секрет `GEMINI_API_KEY` при этом удалить или добавить `AI_PROVIDER=openai`).

Необязательно: секрет `AI_MODEL` — своя модель (по умолчанию `gemini-flash-latest` / `gpt-4o`).

> Ключ **никому не отправляй**, в том числе в чат. Он хранится только в Supabase,
> и мобильное приложение его не видит — все запросы к ИИ идут через функции на сервере.

## Шаг 5. ИИ-функции (3 штуки)
Для каждой функции из таблицы:
1. **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Удали пример кода и вставь содержимое файла.
3. Внизу в поле имени функции впиши **точное имя** из таблицы → **Deploy function**.

| Имя функции (точно так) | Файл для вставки |
|---|---|
| `analyze-food-photo` | [functions-dashboard/analyze-food-photo.ts](https://github.com/tatianagribinichenko-alt/laughing-meme/blob/claude/ai-weight-loss-app-zqb27i/supabase/functions-dashboard/analyze-food-photo.ts) |
| `ai-chat` | [functions-dashboard/ai-chat.ts](https://github.com/tatianagribinichenko-alt/laughing-meme/blob/claude/ai-weight-loss-app-zqb27i/supabase/functions-dashboard/ai-chat.ts) |
| `generate-recipe` | [functions-dashboard/generate-recipe.ts](https://github.com/tatianagribinichenko-alt/laughing-meme/blob/claude/ai-weight-loss-app-zqb27i/supabase/functions-dashboard/generate-recipe.ts) |

Настройку **Verify JWT** не трогай (включена): функции принимают запросы только от вошедших пользователей.

## Шаг 6. Ключи для приложения (публичные)
**Project Settings** → **API Keys** (в старом интерфейсе — **API**). Понадобятся:
- **Project URL** — вида `https://abcdefgh.supabase.co`;
- **anon / publishable key** — длинная строка (`eyJ...` или `sb_publishable_...`).

Эти два значения **публичные**: они и так попадают в приложение. Их можно прислать в чат,
и я подключу приложение. Права пользователей при этом защищают правила RLS в базе.

---

## Что где лежит (для разработчика)
| Что | Исходник | Что вставлять в панель |
|---|---|---|
| Схема БД | `supabase/migrations/0001_init.sql` | `supabase/setup-all.sql` (схема + продукты) |
| Стартовые продукты | `supabase/seed.sql` (генерируется: `cd mobile && npx tsx ../supabase/scripts/generate-seed.ts`) | ↑ входит в `setup-all.sql` |
| ИИ-функции | `supabase/functions/<имя>/index.ts` + `_shared/` | `supabase/functions-dashboard/<имя>.ts` (собирается: `node supabase/scripts/bundle-functions.mjs`) |

Изменил функцию или продукты — пересобери файлы командами из таблицы и вставь заново.

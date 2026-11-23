# 2. Схема базы данных

Полный SQL: [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql).

## Связи (ER-диаграмма)

```mermaid
erDiagram
  auth_users ||--|| profiles : "1:1"
  auth_users ||--o{ nutrition_targets : "история норм"
  auth_users ||--o{ weight_logs : ""
  auth_users ||--o{ meal_entries : ""
  foods ||--o{ meal_entries : "food_id (nullable)"
  recipes ||--o{ meal_entries : "recipe_id (nullable)"
  food_photos ||--o{ meal_entries : "photo_id (nullable)"
  foods ||--o{ food_servings : "1 шт = N г"
  recipes ||--o{ recipe_ingredients : ""
  foods ||--o{ recipe_ingredients : ""
  auth_users ||--o{ habits : ""
  habits ||--o{ habit_logs : "значение за день"
  auth_users ||--o{ schedule_tasks : ""
  schedule_tasks ||--o{ task_completions : ""
  auth_users ||--o{ streaks : "по видам"
  achievements ||--o{ user_achievements : ""
  auth_users ||--o{ workout_plans : ""
  workout_plans ||--o{ workout_sessions : ""
  auth_users ||--o{ ai_conversations : ""
  ai_conversations ||--o{ ai_messages : ""
  auth_users ||--o{ ai_usage : "лимиты"
```

## Таблицы

### Пользователь
| Таблица | Ключевые поля | Комментарий |
|---|---|---|
| `profiles` | sex, birth_date, height_cm, start/target_weight_kg, activity, goal, weekly_rate_kg, allergies[], diet_prefs[], plan, xp, level | создаётся триггером при регистрации |
| `nutrition_targets` | valid_from, kcal, protein_g, fat_g, carbs_g, water_ml, bmr, tdee | **история** норм: старые дни считаются по старой норме |
| `weight_logs` | date, weight_kg, body_fat, waist_cm, photo_path | 1 запись в день |
| `push_tokens` | token, platform | для серверных push |

### Питание
| Таблица | Ключевые поля | Комментарий |
|---|---|---|
| `foods` | name, brand, barcode, kcal/protein/fat/carbs **на 100 г**, is_dish, source, owner_id | `owner_id = null` — общая база |
| `food_servings` | label, grams | «1 яйцо = 55 г» |
| `recipes` | title, servings, cooked_weight_g, КБЖУ на порцию, ai_generated | |
| `recipe_ingredients` | food_id?, name, grams | name — для ИИ-рецептов без привязки к базе |
| `meal_entries` | date, meal, grams, **снимок** name/kcal/БЖУ, source | основа дневника |
| `food_photos` | storage_path, ai_result (jsonb), status | ответы ИИ храним для улучшения промптов |

### Дисциплина
| Таблица | Ключевые поля |
|---|---|
| `habits` | kind, title, target_value, unit, reminder_times[], days_of_week[] |
| `habit_logs` | habit_id, date, value (PK: habit_id+date) |
| `schedule_tasks` | title, category, time_of_day, days_of_week[] или one_off_date, remind_before_min |
| `task_completions` | task_id, date |
| `streaks` | kind, current, longest, last_date, freezes_left |
| `achievements` / `user_achievements` | справочник бейджей / полученные |

### Тренировки и ИИ
| Таблица | Ключевые поля |
|---|---|
| `exercises` | name, muscle_group, equipment, level, met, video_url |
| `workout_plans` | plan (jsonb), ai_generated |
| `workout_sessions` | date, duration_min, kcal_burned |
| `ai_conversations` / `ai_messages` | role, content, meta |
| `ai_usage` | date, feature, count — счётчик для лимитов |

## Важные приёмы (объяснение)

- **RLS (Row Level Security)** — правило в самой БД: «строку видит только владелец» (`user_id = auth.uid()`). Даже если в приложении баг, чужие данные не утекут. Одна политика накладывается циклом на все пользовательские таблицы.
- **Снимок в `meal_entries`** — храним уже посчитанные калории порции, а не только ссылку на продукт. Если продукт отредактируют, вчерашний дневник не изменится.
- **`consume_ai_quota()`** — атомарный счётчик: `insert … on conflict do update … returning`. Два одновременных запроса не обойдут лимит.
- **VIEW `daily_nutrition`** — суммы по дням для графиков без отдельной таблицы. `security_invoker = true` — VIEW соблюдает RLS вызывающего.
- **pg_trgm** — индекс для нечёткого поиска «гречк» → «Гречка отварная».

## Наполнение базы продуктов

1. **Старт**: ~2 000 популярных продуктов и блюд СНГ (таблицы Скурихина + USDA) → `seed.sql`.
2. **Штрих-коды**: Open Food Facts по запросу, с кэшированием в `foods`.
3. **Пользовательские** продукты → модерация → в общую базу (`verified = true`).

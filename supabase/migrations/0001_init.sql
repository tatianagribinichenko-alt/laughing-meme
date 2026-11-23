-- ═══════════════════════════════════════════════════════════════════
-- 0001_init.sql — схема БД приложения для похудения (Supabase / PostgreSQL)
--
-- Принципы:
--  • каждая пользовательская таблица имеет user_id → auth.users и RLS
--    (Row Level Security: пользователь видит только свои строки);
--  • КБЖУ продуктов хранится «на 100 г», в дневник пишется СНИМОК
--    значений (name_snapshot, kcal…) — если продукт потом изменят,
--    история не «поплывёт»;
--  • агрегаты для графиков — через VIEW, без дублирования данных.
-- ═══════════════════════════════════════════════════════════════════

create extension if not exists pg_trgm; -- нечёткий поиск продуктов по названию

-- ─────────── ENUM-типы ───────────
create type sex_t        as enum ('male', 'female');
create type activity_t   as enum ('sedentary', 'light', 'moderate', 'active', 'very_active');
create type goal_t       as enum ('lose', 'maintain', 'gain');
create type meal_t       as enum ('breakfast', 'lunch', 'dinner', 'snack');
create type entry_src_t  as enum ('manual', 'search', 'photo', 'barcode', 'recipe', 'ai_chat');
create type food_src_t   as enum ('system', 'openfoodfacts', 'user', 'ai');
create type plan_t       as enum ('free', 'pro');

-- ═══════════════════ 1. ПОЛЬЗОВАТЕЛЬ ═══════════════════

create table profiles (
  id               uuid primary key references auth.users on delete cascade,
  display_name     text,
  sex              sex_t,
  birth_date       date,
  height_cm        numeric(5,1),
  start_weight_kg  numeric(5,1),
  target_weight_kg numeric(5,1),
  activity         activity_t default 'light',
  goal             goal_t     default 'lose',
  weekly_rate_kg   numeric(3,2) default 0.5,
  allergies        text[] default '{}',          -- ['орехи','лактоза']
  diet_prefs       text[] default '{}',          -- ['вегетарианство','без глютена']
  disliked_foods   text[] default '{}',
  timezone         text default 'Europe/Moscow',
  theme            text default 'system',        -- system | light | dark
  plan             plan_t default 'free',
  plan_expires_at  timestamptz,
  xp               int default 0,
  level            int default 1,
  onboarded_at     timestamptz,
  created_at       timestamptz default now()
);

-- История норм (норма пересчитывается при изменении веса/цели)
create table nutrition_targets (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users on delete cascade,
  valid_from  date not null default current_date,
  kcal        int not null,
  protein_g   int not null,
  fat_g       int not null,
  carbs_g     int not null,
  water_ml    int not null,
  bmr         int,
  tdee        int,
  unique (user_id, valid_from)
);

create table weight_logs (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users on delete cascade,
  date        date not null default current_date,
  weight_kg   numeric(5,1) not null,
  body_fat    numeric(4,1),
  waist_cm    numeric(5,1),
  photo_path  text,                                -- фото «до/после» в Storage
  unique (user_id, date)
);

create table push_tokens (
  user_id     uuid not null references auth.users on delete cascade,
  token       text not null,
  platform    text,
  updated_at  timestamptz default now(),
  primary key (user_id, token)
);

-- ═══════════════════ 2. ПРОДУКТЫ И РЕЦЕПТЫ ═══════════════════

create table foods (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid references auth.users on delete cascade, -- null = общая база
  name        text not null,
  brand       text,
  barcode     text,
  kcal        numeric(6,1) not null,   -- всё на 100 г
  protein     numeric(5,1) not null,
  fat         numeric(5,1) not null,
  carbs       numeric(5,1) not null,
  fiber       numeric(5,1),
  sugar       numeric(5,1),
  is_dish     boolean default false,   -- готовое блюдо («борщ», «цезарь»)
  source      food_src_t default 'system',
  verified    boolean default false,
  created_at  timestamptz default now()
);
create index foods_name_trgm on foods using gin (name gin_trgm_ops);
create unique index foods_barcode_uq on foods (barcode) where barcode is not null and owner_id is null;

-- Удобные порции: «1 шт = 55 г», «1 ст.л. = 17 г»
create table food_servings (
  id       bigint generated always as identity primary key,
  food_id  uuid not null references foods on delete cascade,
  label    text not null,
  grams    numeric(6,1) not null
);

create table recipes (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid references auth.users on delete cascade,
  title            text not null,
  description      text,
  instructions     text[] default '{}',
  servings         int not null default 1,
  cooked_weight_g  numeric(7,1),
  prep_minutes     int,
  -- КБЖУ на порцию — пересчитывается триггером/клиентом через calcRecipe()
  kcal             numeric(6,1),
  protein          numeric(5,1),
  fat              numeric(5,1),
  carbs            numeric(5,1),
  tags             text[] default '{}',
  image_path       text,
  is_public        boolean default false,
  ai_generated     boolean default false,
  created_at       timestamptz default now()
);

create table recipe_ingredients (
  id         bigint generated always as identity primary key,
  recipe_id  uuid not null references recipes on delete cascade,
  food_id    uuid references foods,
  name       text not null,           -- для ИИ-рецептов, где продукта ещё нет в базе
  grams      numeric(7,1) not null
);

create table favorite_foods (
  user_id  uuid references auth.users on delete cascade,
  food_id  uuid references foods on delete cascade,
  primary key (user_id, food_id)
);

-- ═══════════════════ 3. ДНЕВНИК ПИТАНИЯ ═══════════════════

create table food_photos (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users on delete cascade,
  storage_path  text not null,                 -- bucket "food-photos"/{user_id}/{uuid}.jpg
  ai_result     jsonb,                         -- сырой ответ ИИ для отладки и дообучения
  status        text default 'pending',        -- pending | done | failed
  created_at    timestamptz default now()
);

create table meal_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users on delete cascade,
  date          date not null default current_date,
  meal          meal_t not null,
  food_id       uuid references foods,
  recipe_id     uuid references recipes,
  photo_id      uuid references food_photos,
  name_snapshot text not null,
  grams         numeric(7,1) not null,
  kcal          numeric(6,1) not null,         -- уже посчитано на порцию
  protein       numeric(5,1) not null,
  fat           numeric(5,1) not null,
  carbs         numeric(5,1) not null,
  source        entry_src_t default 'manual',
  created_at    timestamptz default now()
);
create index meal_entries_user_date on meal_entries (user_id, date);

-- ═══════════════════ 4. ПРИВЫЧКИ, РАСПИСАНИЕ, ГЕЙМИФИКАЦИЯ ═══════════════════

create table habits (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users on delete cascade,
  kind            text not null,                -- water | steps | sleep | vitamins | custom
  title           text not null,
  icon            text,
  target_value    numeric not null default 1,   -- 2000 (мл), 10000 (шагов), 1 (раз)
  unit            text,                         -- мл | шаги | ч | раз
  reminder_times  time[] default '{}',
  days_of_week    smallint[] default '{1,2,3,4,5,6,7}',
  is_active       boolean default true,
  sort_order      int default 0,
  created_at      timestamptz default now()
);

create table habit_logs (
  habit_id  uuid not null references habits on delete cascade,
  user_id   uuid not null references auth.users on delete cascade,
  date      date not null,
  value     numeric not null default 0,
  primary key (habit_id, date)
);

create table schedule_tasks (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users on delete cascade,
  title              text not null,
  category           text default 'other',    -- meal | workout | water | vitamins | sleep | other
  time_of_day        time not null,
  duration_min       int,
  days_of_week       smallint[] default '{1,2,3,4,5,6,7}', -- повторяющаяся задача
  one_off_date       date,                    -- или разовая
  remind_before_min  int default 0,
  is_active          boolean default true,
  created_at         timestamptz default now()
);

create table task_completions (
  task_id  uuid not null references schedule_tasks on delete cascade,
  user_id  uuid not null references auth.users on delete cascade,
  date     date not null,
  done_at  timestamptz default now(),
  primary key (task_id, date)
);

create table streaks (
  user_id         uuid not null references auth.users on delete cascade,
  kind            text not null,              -- diary | water | workout | all_habits
  current         int default 0,
  longest         int default 0,
  last_date       date,
  freezes_left    int default 1,              -- «заморозка» серии (Pro: 3/мес)
  primary key (user_id, kind)
);

create table achievements (
  code         text primary key,              -- 'streak_7', 'first_photo', 'minus_5kg'
  title        text not null,
  description  text,
  icon         text,
  xp           int default 50
);

create table user_achievements (
  user_id      uuid references auth.users on delete cascade,
  code         text references achievements,
  unlocked_at  timestamptz default now(),
  primary key (user_id, code)
);

-- ═══════════════════ 5. ТРЕНИРОВКИ ═══════════════════

create table exercises (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  muscle_group  text not null,                -- legs | glutes | back | chest | core | cardio ...
  equipment     text default 'none',          -- none | dumbbells | gym | band
  level         text default 'beginner',
  met           numeric(4,1),                 -- для расчёта сожжённых калорий
  video_url     text,
  instructions  text[]
);

create table workout_plans (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users on delete cascade,
  title         text not null,
  plan          jsonb not null,               -- [{day:1, exercises:[{exercise_id, sets, reps, rest_s}]}]
  ai_generated  boolean default false,
  is_active     boolean default true,
  created_at    timestamptz default now()
);

create table workout_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users on delete cascade,
  plan_id       uuid references workout_plans on delete set null,
  date          date not null default current_date,
  duration_min  int,
  kcal_burned   int,
  notes         text
);

-- ═══════════════════ 6. ИИ ═══════════════════

create table ai_conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users on delete cascade,
  title       text,
  created_at  timestamptz default now()
);

create table ai_messages (
  id               bigint generated always as identity primary key,
  conversation_id  uuid not null references ai_conversations on delete cascade,
  user_id          uuid not null references auth.users on delete cascade,
  role             text not null,             -- user | assistant | tool
  content          text,
  meta             jsonb,                     -- вызовы функций, карточки рецептов
  created_at       timestamptz default now()
);

-- Счётчик использования ИИ — для лимитов freemium
create table ai_usage (
  user_id  uuid not null references auth.users on delete cascade,
  date     date not null default current_date,
  feature  text not null,                     -- photo | chat | recipe | workout | insights
  count    int not null default 0,
  primary key (user_id, date, feature)
);

-- Атомарный инкремент + проверка лимита (вызывается из Edge Function)
create or replace function consume_ai_quota(p_feature text, p_limit int)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  insert into ai_usage (user_id, feature, count) values (auth.uid(), p_feature, 1)
  on conflict (user_id, date, feature) do update set count = ai_usage.count + 1
  returning count into v_count;
  return v_count <= p_limit;
end $$;

-- ═══════════════════ 7. VIEW ДЛЯ ГРАФИКОВ ═══════════════════

create view daily_nutrition with (security_invoker = true) as
select user_id, date,
       sum(kcal)    as kcal,
       sum(protein) as protein,
       sum(fat)     as fat,
       sum(carbs)   as carbs,
       count(*)     as entries
from meal_entries
group by user_id, date;

-- ═══════════════════ 8. RLS ═══════════════════

alter table profiles enable row level security;
create policy "own profile" on profiles for all using (id = auth.uid()) with check (id = auth.uid());

-- Одинаковая политика «только свои строки» для всех таблиц с user_id
do $$
declare t text;
begin
  foreach t in array array[
    'nutrition_targets','weight_logs','push_tokens','food_photos','meal_entries',
    'habits','habit_logs','schedule_tasks','task_completions','streaks',
    'user_achievements','workout_plans','workout_sessions',
    'ai_conversations','ai_messages','ai_usage','favorite_foods'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "own rows" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Продукты и рецепты: читать общие + свои, писать только свои
alter table foods enable row level security;
create policy "read foods" on foods for select using (owner_id is null or owner_id = auth.uid());
create policy "write own foods" on foods for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

alter table food_servings enable row level security;
create policy "read servings" on food_servings for select using (true);

alter table recipes enable row level security;
create policy "read recipes" on recipes for select using (is_public or owner_id = auth.uid());
create policy "write own recipes" on recipes for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

alter table recipe_ingredients enable row level security;
create policy "ingredients via recipe" on recipe_ingredients for all using (
  exists (select 1 from recipes r where r.id = recipe_id and (r.is_public or r.owner_id = auth.uid()))
);

alter table exercises enable row level security;
create policy "read exercises" on exercises for select using (true);
alter table achievements enable row level security;
create policy "read achievements" on achievements for select using (true);

-- ═══════════════════ 9. АВТОСОЗДАНИЕ ПРОФИЛЯ ═══════════════════

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id) values (new.id);
  -- привычки по умолчанию
  insert into habits (user_id, kind, title, icon, target_value, unit, sort_order) values
    (new.id, 'water',    'Вода',      'droplet',  2000,  'мл',   0),
    (new.id, 'steps',    'Шаги',      'footprints', 8000, 'шаги', 1),
    (new.id, 'sleep',    'Сон',       'moon',     8,     'ч',    2),
    (new.id, 'vitamins', 'Витамины',  'pill',     1,     'раз',  3);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function handle_new_user();

-- ═══════════════════ 10. STORAGE ═══════════════════
-- Бакет для фото еды: файлы лежат в папке {user_id}/...
insert into storage.buckets (id, name, public) values ('food-photos', 'food-photos', false)
on conflict do nothing;

create policy "own food photos" on storage.objects for all
  using (bucket_id = 'food-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'food-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Стартовые достижения
insert into achievements (code, title, description, icon, xp) values
  ('first_entry', 'Первый шаг',      'Добавь первый приём пищи',            'sparkles', 20),
  ('first_photo', 'Фотограф',        'Распознай блюдо по фото',             'camera',   30),
  ('streak_3',    'Разгон',          '3 дня дневника подряд',               'flame',    50),
  ('streak_7',    'Неделя силы',     '7 дней подряд',                       'flame',    100),
  ('streak_30',   'Железная воля',   '30 дней подряд',                      'trophy',   500),
  ('water_7',     'Гидратация',      'Норма воды 7 дней подряд',            'droplet',  100),
  ('minus_1kg',   'Минус один',      'Сбрось первый килограмм',             'trending-down', 100),
  ('minus_5kg',   'Минус пять',      'Сбрось 5 кг',                         'medal',    300),
  ('macro_hit',   'Точно в цель',    'Попади в норму КБЖУ ±5%',             'target',   50);

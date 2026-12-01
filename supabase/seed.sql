-- seed.sql — стартовая база продуктов (сгенерировано scripts/generate-seed.ts, не редактировать вручную)
-- КБЖУ на 100 г. Повторный запуск безопасен: дубликаты по названию пропускаются.

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Яйцо куриное', 157, 12.7, 11.5, 0.7, false, 'system', true
  where not exists (select 1 from foods where name = 'Яйцо куриное' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 шт', 55)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Овсяные хлопья (сухие)', 352, 12.3, 6.2, 61.8, false, 'system', true
  where not exists (select 1 from foods where name = 'Овсяные хлопья (сухие)' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 порция', 50)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Гречка отварная', 110, 4.2, 1.1, 21.3, false, 'system', true
  where not exists (select 1 from foods where name = 'Гречка отварная' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 порция', 150)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Рис белый отварной', 116, 2.2, 0.5, 24.9, false, 'system', true
  where not exists (select 1 from foods where name = 'Рис белый отварной' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 порция', 150)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Макароны отварные', 112, 3.5, 0.4, 23.2, false, 'system', true
  where not exists (select 1 from foods where name = 'Макароны отварные' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 порция', 150)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Картофель отварной', 82, 2, 0.4, 16.7, false, 'system', true
  where not exists (select 1 from foods where name = 'Картофель отварной' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 шт', 100)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Куриная грудка отварная', 137, 29.8, 1.8, 0.5, false, 'system', true
  where not exists (select 1 from foods where name = 'Куриная грудка отварная' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 филе', 180)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Куриная грудка гриль', 165, 30, 4.2, 0, false, 'system', true
  where not exists (select 1 from foods where name = 'Куриная грудка гриль' and owner_id is null)
  returning id
)
select 1 from f;

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Говядина тушёная', 232, 16.8, 18.3, 0, false, 'system', true
  where not exists (select 1 from foods where name = 'Говядина тушёная' and owner_id is null)
  returning id
)
select 1 from f;

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Индейка (филе) запечённая', 140, 28, 3, 0, false, 'system', true
  where not exists (select 1 from foods where name = 'Индейка (филе) запечённая' and owner_id is null)
  returning id
)
select 1 from f;

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Лосось запечённый', 190, 22, 11, 0, false, 'system', true
  where not exists (select 1 from foods where name = 'Лосось запечённый' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 стейк', 150)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Творог 5%', 121, 17.2, 5, 1.8, false, 'system', true
  where not exists (select 1 from foods where name = 'Творог 5%' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 пачка', 200)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Творог 0%', 71, 16.5, 0.5, 1.3, false, 'system', true
  where not exists (select 1 from foods where name = 'Творог 0%' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 пачка', 200)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Йогурт греческий 2%', 66, 8, 2, 4, false, 'system', true
  where not exists (select 1 from foods where name = 'Йогурт греческий 2%' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 стакан', 140)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Молоко 2.5%', 52, 2.8, 2.5, 4.7, false, 'system', true
  where not exists (select 1 from foods where name = 'Молоко 2.5%' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 стакан', 250)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Сыр твёрдый', 356, 24, 29, 0, false, 'system', true
  where not exists (select 1 from foods where name = 'Сыр твёрдый' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 ломтик', 20)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Хлеб ржаной', 207, 6.6, 1.2, 39.8, false, 'system', true
  where not exists (select 1 from foods where name = 'Хлеб ржаной' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 кусок', 30)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Хлеб цельнозерновой', 247, 13, 3.4, 41, false, 'system', true
  where not exists (select 1 from foods where name = 'Хлеб цельнозерновой' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 кусок', 30)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Банан', 89, 1.1, 0.3, 22.8, false, 'system', true
  where not exists (select 1 from foods where name = 'Банан' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 шт', 120)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Яблоко', 52, 0.3, 0.2, 13.8, false, 'system', true
  where not exists (select 1 from foods where name = 'Яблоко' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 шт', 180)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Огурец', 15, 0.7, 0.1, 3, false, 'system', true
  where not exists (select 1 from foods where name = 'Огурец' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 шт', 120)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Помидор', 20, 0.9, 0.2, 4.2, false, 'system', true
  where not exists (select 1 from foods where name = 'Помидор' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 шт', 120)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Авокадо', 160, 2, 14.7, 8.5, false, 'system', true
  where not exists (select 1 from foods where name = 'Авокадо' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('½ шт', 70)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Масло оливковое', 884, 0, 100, 0, false, 'system', true
  where not exists (select 1 from foods where name = 'Масло оливковое' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 ст.л.', 10)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Орехи грецкие', 654, 15.2, 65.2, 7, false, 'system', true
  where not exists (select 1 from foods where name = 'Орехи грецкие' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('горсть', 30)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Арахисовая паста', 588, 25, 50, 20, false, 'system', true
  where not exists (select 1 from foods where name = 'Арахисовая паста' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 ст.л.', 15)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Протеиновый коктейль (на воде)', 375, 75, 5, 7, false, 'system', true
  where not exists (select 1 from foods where name = 'Протеиновый коктейль (на воде)' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 скуп', 30)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Борщ', 49, 1.1, 2.2, 6.7, true, 'system', true
  where not exists (select 1 from foods where name = 'Борщ' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 тарелка', 300)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Салат «Цезарь» с курицей', 190, 11, 13, 7, true, 'system', true
  where not exists (select 1 from foods where name = 'Салат «Цезарь» с курицей' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 порция', 200)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Сырники', 220, 13, 9, 21, true, 'system', true
  where not exists (select 1 from foods where name = 'Сырники' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 шт', 50)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Плов с курицей', 170, 8, 6, 22, true, 'system', true
  where not exists (select 1 from foods where name = 'Плов с курицей' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 порция', 250)) as s(label, grams);

with f as (
  insert into foods (name, kcal, protein, fat, carbs, is_dish, source, verified)
  select 'Кофе с молоком без сахара', 30, 1.5, 1.5, 2.5, false, 'system', true
  where not exists (select 1 from foods where name = 'Кофе с молоком без сахара' and owner_id is null)
  returning id
)
insert into food_servings (food_id, label, grams)
select id, s.label, s.grams from f, (values ('1 чашка', 200)) as s(label, grams);

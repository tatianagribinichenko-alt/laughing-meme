/**
 * coachDemo.ts — «ИИ-коуч» для демо-режима: ответы по правилам.
 *
 * Повторяет поведение настоящего ИИ с function calling (supabase/functions/ai-chat):
 *  • «запиши 200 г творога» → находит продукт и возвращает команду log (как log_food);
 *  • «сколько осталось?»    → карточка сводки дня (как get_day_summary);
 *  • «что на ужин?»         → карточка рецепта под оставшиеся калории.
 * Чистые функции без React — покрыты тестами (coach.test.ts).
 */
import { macrosForGrams, type Macros } from './nutrition';
import { MEAL_TITLES, mealByTime } from './meals';
import type { Food, MealType } from '@/types/database';

// ─────────── Типы сообщений чата (общие для демо и реального ИИ) ───────────

export interface CoachRecipe {
  title: string;
  minutes: number;
  servingGrams: number;
  per_serving: Macros;
  ingredients: string[];
}

export type CoachCard =
  | { type: 'day'; consumed: Macros; target: Macros }
  | { type: 'recipe'; recipe: CoachRecipe };

export interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  card?: CoachCard;
  /** ИИ записал еду — показываем плашку «Добавлено в дневник» */
  logged?: boolean;
  /** Лимит бесплатных сообщений исчерпан — кнопка Pro */
  paywall?: boolean;
}

// ─────────── Разбор команды «запиши …» ───────────

export interface LogCommand {
  grams: number;
  query: string;
  meal?: MealType;
}

const MEAL_WORDS: Record<string, MealType> = { завтрак: 'breakfast', обед: 'lunch', ужин: 'dinner', перекус: 'snack' };

/**
 * Понимает обе формы: «запиши 200 г творога на обед» и «добавь творог 200 гр».
 * Возвращает null, если это не команда записи или нет веса.
 */
export function parseLogCommand(text: string): LogCommand | null {
  const t = text.toLowerCase().replace(/ё/g, 'е').trim();
  if (!/(запиши|добавь|внеси)/.test(t)) return null;

  const mealMatch = t.match(/(?:на|в)\s+(завтрак|обед|ужин|перекус)/);
  const meal = mealMatch ? MEAL_WORDS[mealMatch[1]] : undefined;
  const clean = t
    .replace(/(?:на|в)\s+(завтрак|обед|ужин|перекус)/, '')
    .replace(/(?:в\s+)?дневник/, '')
    .replace(/пожалуйста|,|\./g, ' ');

  const unit = '(?:г|гр|грамм\\w*)';
  // «запиши 200 г творога»
  let m = clean.match(new RegExp(`(?:запиши|добавь|внеси)\\s+(\\d+(?:[.,]\\d+)?)\\s*${unit}\\s+(.+)`));
  if (m) return { grams: Number(m[1].replace(',', '.')), query: m[2].trim(), meal };
  // «добавь творог 200 г»
  m = clean.match(new RegExp(`(?:запиши|добавь|внеси)\\s+(.+?)\\s+(\\d+(?:[.,]\\d+)?)\\s*${unit}`));
  if (m) return { grams: Number(m[2].replace(',', '.')), query: m[1].trim(), meal };
  return null;
}

/**
 * Поиск продукта по «разговорному» названию: «творога» → «Творог 5%».
 * Отрезаем окончание (падеж) и ищем по началу слова.
 */
export function findFood(query: string, foods: Food[]): Food | null {
  const word = query.toLowerCase().split(/\s+/)[0] ?? '';
  // длинные слова: −2 буквы (творога → твор), 4 буквы: −1 (яйца → яйц, сыра → сыр)
  const stem = word.length > 4 ? word.slice(0, -2) : word.length === 4 ? word.slice(0, -1) : word;
  if (stem.length < 3) return null;
  const starts = foods.find((f) => f.name.toLowerCase().startsWith(stem));
  return starts ?? foods.find((f) => f.name.toLowerCase().includes(stem)) ?? null;
}

// ─────────── Демо-рецепты ───────────

export const DEMO_RECIPES: CoachRecipe[] = [
  {
    title: 'Омлет со шпинатом и сыром', minutes: 10, servingGrams: 230,
    per_serving: { kcal: 320, protein: 24, fat: 22, carbs: 5 },
    ingredients: ['3 яйца', '50 г шпината', '20 г сыра', '1 ч.л. масла'],
  },
  {
    title: 'Творожная запеканка без сахара', minutes: 35, servingGrams: 200,
    per_serving: { kcal: 260, protein: 30, fat: 8, carbs: 16 },
    ingredients: ['200 г творога 5%', '1 яйцо', '20 г овсянки', 'стевия, ваниль'],
  },
  {
    title: 'Курица с овощами в духовке', minutes: 30, servingGrams: 350,
    per_serving: { kcal: 410, protein: 42, fat: 14, carbs: 26 },
    ingredients: ['180 г куриной грудки', '200 г овощей (перец, кабачок, брокколи)', '1 ч.л. масла', 'специи'],
  },
  {
    title: 'Лосось с гречкой и огурцом', minutes: 25, servingGrams: 360,
    per_serving: { kcal: 560, protein: 40, fat: 22, carbs: 46 },
    ingredients: ['150 г лосося', '150 г гречки отварной', '1 огурец', 'лимон'],
  },
];

/** Рецепт, который лучше всего «влезает» в оставшиеся калории (с запасом 10%) */
export function pickRecipe(kcalLeft: number, recipes = DEMO_RECIPES): CoachRecipe {
  const fitting = recipes.filter((r) => r.per_serving.kcal <= kcalLeft * 1.1);
  if (!fitting.length) return [...recipes].sort((a, b) => a.per_serving.kcal - b.per_serving.kcal)[0];
  // из подходящих — самый сытный по белку
  return fitting.sort((a, b) => b.per_serving.protein - a.per_serving.protein)[0];
}

// ─────────── Ответ коуча ───────────

export interface CoachContext {
  foods: Food[];
  consumed: Macros;
  target: Macros;
  now: Date;
}

export interface CoachReply {
  text: string;
  card?: CoachCard;
  log?: { food: Food; grams: number; meal: MealType; macros: Macros };
}

export function demoReply(input: string, ctx: CoachContext): CoachReply {
  const t = input.toLowerCase().replace(/ё/g, 'е');
  const kcalLeft = Math.round(ctx.target.kcal - ctx.consumed.kcal);
  const proteinLeft = Math.max(0, Math.round(ctx.target.protein - ctx.consumed.protein));

  // 1. Записать еду
  const cmd = parseLogCommand(input);
  if (cmd) {
    const food = findFood(cmd.query, ctx.foods);
    if (!food) {
      return { text: `Не нашёл «${cmd.query}» в базе продуктов. Попробуй другое название или добавь через поиск (кнопка «+»).` };
    }
    const meal = cmd.meal ?? mealByTime(ctx.now);
    const macros = macrosForGrams(food, cmd.grams);
    const left = Math.round(kcalLeft - macros.kcal);
    return {
      text:
        `Готово! В «${MEAL_TITLES[meal]}» добавлено: ${food.name}, ${cmd.grams} г — ${Math.round(macros.kcal)} ккал ` +
        `(Б ${macros.protein} · Ж ${macros.fat} · У ${macros.carbs}). ` +
        (left >= 0 ? `До нормы осталось ${left} ккал.` : `Это на ${-left} ккал больше нормы — не страшно, завтра продолжим по плану.`),
      log: { food, grams: cmd.grams, meal, macros },
    };
  }

  // 2. Что съесть / рецепт — проверяем раньше «сколько», чтобы «сколько калорий в ужине» не перехватывалось
  if (/(что (мне )?(съесть|приготовить|поесть)|рецепт|идея|на ужин|на обед|на завтрак|перекусить)/.test(t)) {
    const r = pickRecipe(Math.max(kcalLeft, 250));
    return {
      text:
        kcalLeft > 0
          ? `Осталось ${kcalLeft} ккал и ${proteinLeft} г белка. Вот вариант, который хорошо закроет белок:`
          : 'Норма на сегодня уже набрана, поэтому вот лёгкий вариант с упором на белок:',
      card: { type: 'recipe', recipe: r },
    };
  }

  // 3. Сводка дня
  if (/(сколько|осталось|итог|как (у меня )?(мой )?день|норм)/.test(t)) {
    return {
      text:
        kcalLeft >= 0
          ? `Сегодня съедено ${Math.round(ctx.consumed.kcal)} из ${ctx.target.kcal} ккал. Осталось ${kcalLeft} ккал, белка добрать ~${proteinLeft} г.`
          : `Сегодня ${Math.round(ctx.consumed.kcal)} ккал — на ${-kcalLeft} больше нормы. Прогулка 30–40 минут поможет, а завтра просто вернись к плану.`,
      card: { type: 'day', consumed: ctx.consumed, target: ctx.target },
    };
  }

  // 4. Плато
  if (/(вес (стоит|не уходит|не снижается)|плато|не худею)/.test(t)) {
    return {
      text:
        'Плато 1–3 недели — нормально: часто это задержка воды (соль, стресс, цикл, новая нагрузка), а жир при этом уходит. ' +
        'Что проверить: 1) точность граммовки и «скрытые» масла и соусы; 2) белок на уровне нормы; 3) сон 7+ часов; 4) шаги 8–10 тыс. ' +
        'Смотри на средний вес за неделю, а не на одно утро.',
    };
  }

  // 5. Вода
  if (/(вод|пить|жажд)/.test(t)) {
    return { text: 'Норма воды — около 30 мл на кг веса. Удобно пить стакан перед каждым приёмом пищи: так легче не путать жажду с голодом.' };
  }

  // 6. Приветствие
  if (/(привет|здравств|добр(ое|ый))/.test(t)) {
    return { text: 'Привет! Я твой коуч по питанию. Спроси, сколько осталось на сегодня, что съесть на ужин, или скажи «запиши 150 г гречки».' };
  }

  // 7. Не понял
  return {
    text:
      'В демо-режиме я понимаю такие вопросы: «Сколько мне осталось?», «Что съесть на ужин?», «Почему вес стоит?» ' +
      'и команды вроде «Запиши 200 г творога на обед». С подключённым ИИ можно спрашивать что угодно.',
  };
}

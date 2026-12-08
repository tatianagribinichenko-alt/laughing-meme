/**
 * nutrition.ts — ядро расчёта калорий и БЖУ.
 *
 * Чистые функции без зависимостей от React/Supabase:
 *  - легко тестировать;
 *  - тот же файл можно скопировать в Edge Function или Telegram-бота.
 *
 * Формула: Миффлин — Сан Жеор (Mifflin–St Jeor), самая точная
 * из «простых» формул для оценки базового обмена (BMR).
 */

// ─────────────────────────── Типы ───────────────────────────

export type Sex = 'male' | 'female';

/** Уровень активности → коэффициент к BMR (PAL, physical activity level) */
export type ActivityLevel =
  | 'sedentary' // сидячий образ жизни, < 5k шагов
  | 'light' // 1–3 тренировки в неделю
  | 'moderate' // 3–5 тренировок
  | 'active' // 6–7 тренировок
  | 'very_active'; // физическая работа + тренировки

export type Goal = 'lose' | 'maintain' | 'gain';

export interface UserParams {
  sex: Sex;
  age: number; // полных лет
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: Goal;
  /** Желаемый темп, кг в неделю (0.25–1). Для maintain игнорируется. */
  weeklyRateKg?: number;
}

export interface Macros {
  kcal: number;
  protein: number; // граммы
  fat: number;
  carbs: number;
}

export interface NutritionTargets extends Macros {
  bmr: number; // базовый обмен
  tdee: number; // суточный расход с учётом активности
  waterMl: number;
  /** Сработало ли ограничение безопасного минимума калорий */
  clampedToMinimum: boolean;
}

// ─────────────────────────── Константы ───────────────────────────

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

/** Калорий в 1 г макронутриента (коэффициенты Атуотера) */
export const KCAL_PER_GRAM = { protein: 4, fat: 9, carbs: 4 } as const;

/** ~7700 ккал энергии в 1 кг жировой ткани */
const KCAL_PER_KG_FAT = 7700;

/** Безопасный минимум калорий без контроля врача */
const MIN_KCAL: Record<Sex, number> = { female: 1200, male: 1500 };

/** Максимальный дефицит — 25% от TDEE (иначе теряется мышечная масса) */
const MAX_DEFICIT_RATIO = 0.25;

// ─────────────────────────── Базовые расчёты ───────────────────────────

/** BMR по Миффлину — Сан Жеору */
export function calcBMR({ sex, age, heightCm, weightKg }: UserParams): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

/** TDEE = BMR × коэффициент активности */
export function calcTDEE(params: UserParams): number {
  return calcBMR(params) * ACTIVITY_FACTORS[params.activity];
}

export function calcBMI(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

/**
 * Вес для расчёта белка.
 * При ожирении (ИМТ > 30) считать белок от фактического веса неверно —
 * получится 250+ г. Берём вес, соответствующий ИМТ 25.
 */
function proteinReferenceWeight(weightKg: number, heightCm: number): number {
  const bmi = calcBMI(weightKg, heightCm);
  if (bmi <= 30) return weightKg;
  const m = heightCm / 100;
  return 25 * m * m;
}

// ─────────────────────────── Главная функция ───────────────────────────

/**
 * Считает дневную норму калорий, БЖУ и воды.
 *
 * Логика:
 *  1. TDEE.
 *  2. Цель: похудение → дефицит по темпу (не больше 25% и не ниже минимума);
 *     набор → профицит; поддержание → TDEE.
 *  3. Белок: 2.0 г/кг при похудении (сохраняем мышцы), 1.6 — иначе.
 *  4. Жиры: 0.9 г/кг, но не меньше 25% калорий (гормональное здоровье).
 *  5. Углеводы: всё, что осталось.
 */
export function calcTargets(params: UserParams): NutritionTargets {
  validate(params);

  const bmr = calcBMR(params);
  const tdee = calcTDEE(params);
  const rate = clamp(params.weeklyRateKg ?? 0.5, 0.1, 1);

  let kcal = tdee;
  let clampedToMinimum = false;

  if (params.goal === 'lose') {
    const desiredDeficit = (rate * KCAL_PER_KG_FAT) / 7; // ккал/день
    const deficit = Math.min(desiredDeficit, tdee * MAX_DEFICIT_RATIO);
    kcal = tdee - deficit;
    if (kcal < MIN_KCAL[params.sex]) {
      kcal = MIN_KCAL[params.sex];
      clampedToMinimum = true;
    }
  } else if (params.goal === 'gain') {
    // Набор: ~0.25–0.5 кг/нед → профицит 10–15%, без «грязного» балка
    const surplus = Math.min((rate * KCAL_PER_KG_FAT) / 7, tdee * 0.15);
    kcal = tdee + surplus;
  }

  // Белок
  const refWeight = proteinReferenceWeight(params.weightKg, params.heightCm);
  const proteinPerKg = params.goal === 'lose' ? 2.0 : 1.6;
  let protein = refWeight * proteinPerKg;

  // Жиры
  let fat = Math.max(params.weightKg * 0.9, (kcal * 0.25) / KCAL_PER_GRAM.fat);
  // но не больше 35% калорий
  fat = Math.min(fat, (kcal * 0.35) / KCAL_PER_GRAM.fat);

  // Углеводы — остаток
  let carbs =
    (kcal - protein * KCAL_PER_GRAM.protein - fat * KCAL_PER_GRAM.fat) /
    KCAL_PER_GRAM.carbs;

  // Защита: при очень низких калориях углеводы могут уйти в минус —
  // тогда урезаем белок до 1.6 г/кг и оставляем минимум 50 г углеводов.
  if (carbs < 50) {
    protein = refWeight * 1.6;
    carbs = Math.max(
      50,
      (kcal - protein * KCAL_PER_GRAM.protein - fat * KCAL_PER_GRAM.fat) /
        KCAL_PER_GRAM.carbs,
    );
  }

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    kcal: Math.round(kcal),
    protein: Math.round(protein),
    fat: Math.round(fat),
    carbs: Math.round(carbs),
    waterMl: calcWaterMl(params.weightKg, params.activity),
    clampedToMinimum,
  };
}

/** Вода: 30 мл/кг + 500 мл при высокой активности, округление до 250 мл */
export function calcWaterMl(weightKg: number, activity: ActivityLevel): number {
  const bonus = activity === 'active' || activity === 'very_active' ? 500 : 0;
  return Math.round((weightKg * 30 + bonus) / 250) * 250;
}

/** Прогноз: сколько недель до целевого веса при текущем дефиците */
export function estimateWeeksToGoal(
  currentKg: number,
  targetKg: number,
  dailyDeficitKcal: number,
): number | null {
  if (dailyDeficitKcal <= 0) return null;
  const kgPerWeek = (dailyDeficitKcal * 7) / KCAL_PER_KG_FAT;
  return Math.ceil(Math.abs(currentKg - targetKg) / kgPerWeek);
}

// ─────────────────────────── Продукты и рецепты ───────────────────────────

/** Пищевая ценность на 100 г — так хранится каждый продукт в БД */
export interface Per100g {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

/** КБЖУ конкретной порции: (значение на 100 г) × граммы / 100 */
export function macrosForGrams(food: Per100g, grams: number): Macros {
  const k = grams / 100;
  return {
    kcal: round1(food.kcal * k),
    protein: round1(food.protein * k),
    fat: round1(food.fat * k),
    carbs: round1(food.carbs * k),
  };
}

/** Сумма списка (итог за приём пищи / день) */
export function sumMacros(items: Macros[]): Macros {
  return items.reduce(
    (acc, m) => ({
      kcal: round1(acc.kcal + m.kcal),
      protein: round1(acc.protein + m.protein),
      fat: round1(acc.fat + m.fat),
      carbs: round1(acc.carbs + m.carbs),
    }),
    { kcal: 0, protein: 0, fat: 0, carbs: 0 },
  );
}

export interface RecipeIngredient {
  food: Per100g;
  grams: number; // вес в сыром виде
}

export interface RecipeNutrition {
  total: Macros;
  perServing: Macros;
  per100g: Macros;
  servingWeightG: number;
}

/**
 * Авторасчёт КБЖУ рецепта.
 *
 * @param cookedWeightG — вес готового блюда после варки/жарки.
 *   Важно: при варке гречки вес растёт в ~2.5 раза, при жарке мяса
 *   падает на ~30%. Без готового веса «на 100 г» будет неверным.
 *   Если не указан — берём сумму сырых ингредиентов.
 */
export function calcRecipe(
  ingredients: RecipeIngredient[],
  servings: number,
  cookedWeightG?: number,
): RecipeNutrition {
  if (servings <= 0) throw new Error('servings must be > 0');

  const total = sumMacros(ingredients.map((i) => macrosForGrams(i.food, i.grams)));
  const rawWeight = ingredients.reduce((s, i) => s + i.grams, 0);
  const finalWeight = cookedWeightG && cookedWeightG > 0 ? cookedWeightG : rawWeight;

  const divide = (m: Macros, d: number): Macros => ({
    kcal: round1(m.kcal / d),
    protein: round1(m.protein / d),
    fat: round1(m.fat / d),
    carbs: round1(m.carbs / d),
  });

  return {
    total,
    perServing: divide(total, servings),
    per100g: finalWeight > 0 ? divide(total, finalWeight / 100) : divide(total, 1),
    servingWeightG: Math.round(finalWeight / servings),
  };
}

/** Процент выполнения цели (для колец), 0..∞ — >1 значит «перебор» */
export function progress(consumed: number, target: number): number {
  return target > 0 ? consumed / target : 0;
}

// ─────────────────────────── Утилиты ───────────────────────────

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function round1(v: number) {
  return Math.round(v * 10) / 10;
}

function validate(p: UserParams) {
  if (p.age < 14 || p.age > 100) throw new Error('Возраст должен быть 14–100');
  if (p.heightCm < 120 || p.heightCm > 230) throw new Error('Рост 120–230 см');
  if (p.weightKg < 35 || p.weightKg > 300) throw new Error('Вес 35–300 кг');
}

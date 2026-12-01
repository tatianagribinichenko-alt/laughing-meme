/**
 * Типы строк БД (вручную, ключевые таблицы).
 * В реальном проекте генерируются командой:
 *   npx supabase gen types typescript --project-id <id> > src/types/supabase.ts
 */
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type EntrySource = 'manual' | 'search' | 'photo' | 'barcode' | 'recipe' | 'ai_chat';

export interface Food {
  id: string;
  name: string;
  brand: string | null;
  barcode: string | null;
  kcal: number; // на 100 г
  protein: number;
  fat: number;
  carbs: number;
  is_dish: boolean;
  /** Удобные порции из таблицы food_servings: «1 шт = 55 г» */
  servings?: { label: string; grams: number }[];
}

export interface MealEntry {
  id: string;
  user_id: string;
  date: string; // YYYY-MM-DD
  meal: MealType;
  food_id: string | null;
  recipe_id: string | null;
  photo_id: string | null;
  name_snapshot: string;
  grams: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  source: EntrySource;
  created_at: string;
}

export type NewMealEntry = Omit<MealEntry, 'id' | 'user_id' | 'created_at'>;

export interface NutritionTarget {
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  water_ml: number;
}

/** Результат ИИ-распознавания фото (совпадает с JSON-схемой в Edge Function) */
export interface PhotoAnalysisItem {
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  confidence: number; // 0..1
}

export interface PhotoAnalysis {
  photo_id: string;
  is_food: boolean;
  dish_name: string;
  items: PhotoAnalysisItem[];
  notes: string;
}

export interface AiRecipe {
  title: string;
  description: string;
  servings: number;
  prep_minutes: number;
  ingredients: { name: string; grams: number; kcal: number; protein: number; fat: number; carbs: number }[];
  steps: string[];
  per_serving: { kcal: number; protein: number; fat: number; carbs: number };
  tags: string[];
}

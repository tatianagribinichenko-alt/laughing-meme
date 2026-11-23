/**
 * foodSearch.ts — поиск продуктов по названию и по штрих-коду.
 *
 * Стратегия штрих-кода (cache-aside):
 *  1. ищем в своей БД (foods.barcode);
 *  2. не нашли → Open Food Facts (бесплатная открытая база, 3+ млн товаров,
 *     хорошо покрывает РФ/СНГ);
 *  3. найденное сохраняем в foods как source='openfoodfacts' — следующий
 *     пользователь получит ответ мгновенно из нашей БД.
 */
import { supabase } from '@/lib/supabase';
import type { Food } from '@/types/database';

export async function searchFoods(query: string, limit = 25): Promise<Food[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  // ilike + индекс pg_trgm: «гречк» найдёт «Гречка отварная»
  const { data, error } = await supabase
    .from('foods')
    .select('id, name, brand, barcode, kcal, protein, fat, carbs, is_dish')
    .ilike('name', `%${q}%`)
    .order('verified', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data as Food[];
}

export async function findByBarcode(barcode: string): Promise<Food | null> {
  const { data } = await supabase
    .from('foods')
    .select('id, name, brand, barcode, kcal, protein, fat, carbs, is_dish')
    .eq('barcode', barcode)
    .order('verified', { ascending: false }) // проверенная глобальная запись — первой
    .limit(1)
    .maybeSingle();
  if (data) return data as Food;

  const res = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,product_name_ru,brands,nutriments`,
    { headers: { 'User-Agent': 'FitAI/1.0' } },
  );
  if (!res.ok) return null;
  const json = await res.json();
  const p = json.product;
  const n = p?.nutriments;
  if (!p || !n || n['energy-kcal_100g'] == null) return null;

  const food = {
    name: p.product_name_ru || p.product_name || 'Без названия',
    brand: p.brands ?? null,
    barcode,
    kcal: Number(n['energy-kcal_100g']),
    protein: Number(n.proteins_100g ?? 0),
    fat: Number(n.fat_100g ?? 0),
    carbs: Number(n.carbohydrates_100g ?? 0),
    source: 'openfoodfacts' as const,
  };

  // Кэшируем. Глобальные записи (owner_id = null) пишет только сервер,
  // поэтому сохраняем как личный продукт пользователя; модерация
  // переносит проверенные в общую базу.
  const { data: user } = await supabase.auth.getUser();
  const { data: saved } = await supabase
    .from('foods')
    .insert({ ...food, owner_id: user.user?.id })
    .select('id, name, brand, barcode, kcal, protein, fat, carbs, is_dish')
    .single();

  return (saved as Food) ?? ({ id: '', is_dish: false, ...food } as Food);
}

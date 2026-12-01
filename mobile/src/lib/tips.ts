/**
 * tips.ts — «совет дня» по простым правилам, БЕЗ вызова ИИ.
 *
 * Почему не ИИ: совет нужен при каждом открытии главного экрана.
 * Правила работают мгновенно, бесплатно и офлайн, а ИИ оставляем
 * для еженедельного глубокого анализа (Pro).
 *
 * Правила проверяются по приоритету — показываем самое важное.
 * Тон: без стыда и восклицаний, всегда с конкретным действием.
 */
import type { Macros } from './nutrition';

export interface DayContext {
  hour: number; // 0–23
  consumed: Macros;
  target: Macros;
  entriesCount: number;
  waterMl: number;
  waterTargetMl: number;
}

export interface Tip {
  icon: string;
  text: string;
}

export function dailyTip(c: DayContext): Tip {
  const kcalLeft = Math.round(c.target.kcal - c.consumed.kcal);

  // 1. Перебор калорий > 5% — спокойно предлагаем, как скомпенсировать
  if (c.consumed.kcal > c.target.kcal * 1.05) {
    return {
      icon: '🧘',
      text: `Сегодня +${-kcalLeft} ккал к норме — это нормально. Прогулка 30–40 минут сожжёт около 150 ккал, а завтра просто вернись к плану.`,
    };
  }

  // 2. Утро, а дневник пуст
  if (c.entriesCount === 0 && c.hour >= 10) {
    return { icon: '📝', text: 'Запиши завтрак — даже примерно. Регулярный дневник важнее идеальной точности.' };
  }

  // 3. Вода отстаёт во второй половине дня
  if (c.hour >= 14 && c.waterMl < c.waterTargetMl * 0.5) {
    return {
      icon: '💧',
      text: `Выпито ${fmtL(c.waterMl)} из ${fmtL(c.waterTargetMl)} л. Поставь стакан воды рядом — жажду легко принять за голод.`,
    };
  }

  // 4. Мало белка к вечеру — подсказываем конкретные продукты
  const proteinLeft = Math.round(c.target.protein - c.consumed.protein);
  if (c.hour >= 15 && c.consumed.protein < c.target.protein * 0.6) {
    return {
      icon: '🥚',
      text: `Белка пока ${Math.round(c.consumed.protein)} из ${c.target.protein} г. Добери ~${proteinLeft} г: 200 г творога 5% — 34 г, 150 г курицы — 45 г.`,
    };
  }

  // 5. Всё по плану
  if (kcalLeft > 0) {
    return { icon: '✨', text: `Осталось ${kcalLeft} ккал и ${Math.max(proteinLeft, 0)} г белка. Хороший темп!` };
  }
  return { icon: '🎯', text: 'Норма на сегодня выполнена. Отличная работа!' };
}

function fmtL(ml: number) {
  return (ml / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
}

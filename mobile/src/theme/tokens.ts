/**
 * tokens.ts — дизайн-токены (единый источник цветов/отступов/шрифтов).
 *
 * Зачем дублировать то, что уже есть в Tailwind?
 *  NativeWind (className) покрывает 95% UI, но некоторые места требуют
 *  цвет строкой в JS: SVG-кольца (stroke), графики, StatusBar, Reanimated.
 *  Значения здесь ДОЛЖНЫ совпадать с global.css.
 */
import { useColorScheme } from 'react-native';

export const palette = {
  light: {
    bg: '#F5F5F2', // фон экрана — тёплый off-white, не «больничный» белый
    surface: '#FFFFFF', // карточки
    surface2: '#EDEDE8', // вложенные блоки, инпуты, «пустые» части колец
    border: '#E2E2DC',
    text: '#0E0F0C', // почти чёрный
    textMuted: '#6B6E66',
    accent: '#C8F04A', // «Volt» — фирменный лайм
    accentInk: '#0E0F0C', // текст ПОВЕРХ акцента (лайм + белый = нечитаемо)
    accentStrong: '#5B7A00', // акцент для текста/иконок на светлом фоне
    danger: '#E5484D',
    success: '#30A46C',
  },
  dark: {
    bg: '#0B0C0A',
    surface: '#151714',
    surface2: '#20231F',
    border: '#2A2D28',
    text: '#F2F3EE',
    textMuted: '#9A9D94',
    accent: '#C8F04A',
    accentInk: '#0E0F0C',
    accentStrong: '#C8F04A',
    danger: '#FF6369',
    success: '#3DD68C',
  },
} as const;

/** Цвета макросов одинаковы в обеих темах — пользователь запоминает их */
export const macroColors = {
  kcal: '#C8F04A', // калории = фирменный акцент
  protein: '#FF7A59', // коралловый
  fat: '#FFC53D', // янтарный
  carbs: '#5AA9FF', // голубой
  water: '#3EC7E0', // бирюзовый
} as const;

export const radius = { sm: 10, md: 16, lg: 24, xl: 32, full: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const fonts = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const;

export type ThemeColors = Record<keyof (typeof palette)['light'], string>;

/** Хук: текущая палитра для JS-кода (SVG, графики) */
export function useThemeColors(): ThemeColors {
  // RN-хук видит и системную тему, и ручную (Appearance.setColorScheme)
  return useColorScheme() === 'dark' ? palette.dark : palette.light;
}

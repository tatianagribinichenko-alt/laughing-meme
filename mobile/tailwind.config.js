/** @type {import('tailwindcss').Config} */
// Цвета берутся из CSS-переменных (global.css) → одна className
// работает в обеих темах: `bg-surface text-text` без `dark:` дублей.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: v('bg'),
        surface: v('surface'),
        'surface-2': v('surface-2'),
        border: v('border'),
        text: v('text'),
        muted: v('text-muted'),
        accent: v('accent'),
        'accent-ink': v('accent-ink'),
        'accent-strong': v('accent-strong'),
        danger: v('danger'),
        success: v('success'),
        protein: '#FF7A59',
        fat: '#FFC53D',
        carbs: '#5AA9FF',
        water: '#3EC7E0',
      },
      fontFamily: {
        sans: ['Manrope_500Medium'],
        regular: ['Manrope_400Regular'],
        semibold: ['Manrope_600SemiBold'],
        bold: ['Manrope_700Bold'],
        extrabold: ['Manrope_800ExtraBold'],
      },
      // Типографическая шкала (размер / межстрочный)
      fontSize: {
        caption: ['12px', '16px'],
        body: ['15px', '22px'],
        title: ['17px', '24px'],
        h2: ['22px', '28px'],
        h1: ['28px', '34px'],
        display: ['44px', '48px'], // крупные цифры: «1 465 ккал»
      },
      borderRadius: { card: '24px', btn: '16px' },
    },
  },
  plugins: [],
};

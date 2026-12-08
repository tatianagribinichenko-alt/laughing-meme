/**
 * ProgressRing — анимированный кольцевой индикатор (как в Apple Fitness).
 *
 * Как работает:
 *  - рисуем 2 круга SVG: «дорожку» (фон) и «прогресс»;
 *  - длина окружности C = 2πr; strokeDasharray = C делает штрих длиной
 *    во весь круг, а strokeDashoffset = C × (1 − p) «прячет» его часть;
 *  - Reanimated анимирует offset на UI-потоке → 60 fps даже на слабых Android.
 *  - при перевыполнении (>100%) кольцо становится цветом «overColor».
 */
import React, { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useThemeColors } from '@/theme/tokens';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Props {
  /** 0..1+ (1 = 100%) */
  progress: number;
  size?: number;
  strokeWidth?: number;
  color: string;
  overColor?: string;
  children?: React.ReactNode; // контент в центре кольца
}

export function ProgressRing({
  progress,
  size = 120,
  strokeWidth = 12,
  color,
  overColor,
  children,
}: Props) {
  const c = useThemeColors();
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;

  const animated = useSharedValue(0);
  useEffect(() => {
    // визуально ограничиваем 100%, но цвет показывает перебор
    animated.value = withTiming(Math.min(progress, 1), {
      duration: 900,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress, animated]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animated.value),
  }));

  const isOver = progress > 1.05;

  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      {/* rotate -90: старт кольца сверху, а не справа */}
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={c.surface2}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={isOver ? overColor ?? c.danger : color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          animatedProps={animatedProps}
          fill="none"
        />
      </Svg>
      {children}
    </View>
  );
}

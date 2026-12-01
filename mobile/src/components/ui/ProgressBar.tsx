/**
 * ProgressBar — горизонтальная полоса прогресса с анимацией ширины.
 * Используется для воды, привычек, XP.
 */
import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';

export function ProgressBar({ progress, color, height = 8 }: { progress: number; color: string; height?: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withTiming(Math.min(Math.max(progress, 0), 1), { duration: 600, easing: Easing.out(Easing.cubic) });
  }, [progress, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));

  return (
    <View className="w-full overflow-hidden rounded-full bg-surface-2" style={{ height }}>
      <Animated.View style={[{ height, backgroundColor: color, borderRadius: 999 }, style]} />
    </View>
  );
}

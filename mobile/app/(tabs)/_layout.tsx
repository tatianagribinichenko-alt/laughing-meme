/**
 * Нижняя навигация: 5 вкладок. Центральная «+» — быстрое добавление
 * (самое частое действие должно быть в один тап большим пальцем).
 */
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { Home, BookOpen, Plus, Sparkles, CalendarCheck } from 'lucide-react-native';
import { useThemeColors } from '@/theme/tokens';

export default function TabsLayout() {
  const c = useThemeColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.text,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, height: 84, paddingTop: 8 },
        tabBarLabelStyle: { fontFamily: 'Manrope_600SemiBold', fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Сегодня', tabBarIcon: ({ color }) => <Home color={color} size={22} /> }} />
      <Tabs.Screen name="diary" options={{ title: 'Дневник', tabBarIcon: ({ color }) => <BookOpen color={color} size={22} /> }} />
      <Tabs.Screen
        name="add"
        options={{
          title: '',
          tabBarIcon: () => (
            // Круг — отдельный View: padding на самой SVG-иконке сжимает её на web
            <View style={{ backgroundColor: c.accent, borderRadius: 999, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
              <Plus color={c.accentInk} size={26} strokeWidth={2.5} />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="coach" options={{ title: 'ИИ-коуч', tabBarIcon: ({ color }) => <Sparkles color={color} size={22} /> }} />
      <Tabs.Screen name="plan" options={{ title: 'План', tabBarIcon: ({ color }) => <CalendarCheck color={color} size={22} /> }} />
    </Tabs>
  );
}

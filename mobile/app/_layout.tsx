/**
 * Корневой layout: шрифты, тема, React Query, жесты, редирект по авторизации.
 */
import '../global.css';
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useColorScheme, cssInterop } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';

// Сторонние компоненты не понимают className, пока их не зарегистрировать в NativeWind
cssInterop(SafeAreaView, { className: 'style' });
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { DEMO } from '@/lib/demo';
import { onboardedStore } from '@/lib/session';

SplashScreen.preventAutoHideAsync();
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold,
  });
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const onboarded = useSyncExternalStore(onboardedStore.subscribe, onboardedStore.get);
  const { colorScheme } = useColorScheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (DEMO) return; // в демо Supabase не трогаем
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      onboardedStore.update(() => undefined);
      return;
    }
    supabase.from('profiles').select('onboarded_at').eq('id', session.user.id).single()
      .then(({ data }) => onboardedStore.update(() => !!data?.onboarded_at));
  }, [session]);

  // Маршрутизация: нет сессии → вход; нет онбординга → онбординг; иначе табы
  useEffect(() => {
    if (session === undefined || !fontsLoaded) return;
    SplashScreen.hideAsync();
    const group = segments[0];
    if (session && onboarded === undefined) return; // профиль ещё грузится — не дёргаем экран
    if (!session && group !== '(auth)') router.replace('/(auth)/sign-in');
    else if (session && !onboarded && group !== 'onboarding') router.replace('/onboarding');
    else if (session && onboarded && (group === '(auth)' || group === 'onboarding')) router.replace('/(tabs)');
  }, [session, onboarded, fontsLoaded, segments, router]);

  // Демо-режим: без авторизации, сразу на онбординг
  useEffect(() => {
    if (!DEMO || !fontsLoaded) return;
    SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="photo" options={{ presentation: 'modal' }} />
        </Stack>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

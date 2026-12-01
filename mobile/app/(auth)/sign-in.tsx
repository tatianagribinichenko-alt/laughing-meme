/**
 * Экран входа и регистрации (почта + пароль).
 *
 * Почему почта+пароль, а не «волшебная ссылка»: ссылка из письма должна открыть
 * приложение (deep link), а это требует настройки и не работает в Expo Go.
 * Пароль работает везде сразу. Вход через Apple/Google — следующий этап.
 *
 * После входа ничего не делаем вручную: корневой layout видит новую сессию
 * (onAuthStateChange) и сам ведёт на онбординг или в приложение.
 */
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { authErrorText, isEmail } from '@/lib/authErrors';
import { useThemeColors } from '@/theme/tokens';

type Mode = 'signIn' | 'signUp';

export default function SignInScreen() {
  const c = useThemeColors();
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const valid = isEmail(email) && password.length >= 6;

  async function submit() {
    if (!valid || loading) return;
    setLoading(true);
    setError(null);
    setInfo(null);
    const creds = { email: email.trim().toLowerCase(), password };
    try {
      if (mode === 'signIn') {
        const { error } = await supabase.auth.signInWithPassword(creds);
        if (error) setError(authErrorText(error.message));
      } else {
        const { data, error } = await supabase.auth.signUp(creds);
        if (error) setError(authErrorText(error.message));
        // Если в Supabase включено подтверждение почты — сессии ещё нет
        else if (!data.session) {
          setInfo(`Письмо отправлено на ${creds.email}. Открой ссылку из письма, затем вернись и войди.`);
          setMode('signIn');
        }
      }
    } catch (e) {
      setError(authErrorText((e as Error).message));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <KeyboardAvoidingView className="flex-1 justify-center px-6" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text className="font-extrabold text-display text-text">FitAI</Text>
        <Text className="mt-1 text-body text-muted">Питание и привычки с ИИ-коучем</Text>

        {/* Вход / Регистрация */}
        <View className="mt-8 flex-row rounded-btn bg-surface p-1">
          {(['signIn', 'signUp'] as Mode[]).map((m) => (
            <Pressable
              key={m}
              onPress={() => {
                setMode(m);
                setError(null);
              }}
              className={`flex-1 items-center rounded-xl py-2.5 ${mode === m ? 'bg-accent' : ''}`}
            >
              <Text className={`font-bold text-body ${mode === m ? 'text-accent-ink' : 'text-muted'}`}>
                {m === 'signIn' ? 'Вход' : 'Регистрация'}
              </Text>
            </Pressable>
          ))}
        </View>

        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Почта"
          placeholderTextColor={c.textMuted}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          accessibilityLabel="Почта"
          className="mt-4 rounded-btn bg-surface px-4 py-4 text-body text-text"
        />
        <View className="mt-3 flex-row items-center rounded-btn bg-surface pr-3">
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={mode === 'signUp' ? 'Пароль (от 6 символов)' : 'Пароль'}
            placeholderTextColor={c.textMuted}
            secureTextEntry={!showPassword}
            autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
            accessibilityLabel="Пароль"
            onSubmitEditing={submit}
            className="flex-1 px-4 py-4 text-body text-text"
          />
          <Pressable hitSlop={10} onPress={() => setShowPassword((v) => !v)} accessibilityLabel="Показать пароль">
            <Text className="text-caption text-muted">{showPassword ? 'Скрыть' : 'Показать'}</Text>
          </Pressable>
        </View>

        {error && <Text className="mt-3 text-body text-danger">{error}</Text>}
        {info && <Text className="mt-3 text-body text-success">{info}</Text>}

        <Pressable
          onPress={submit}
          disabled={!valid || loading}
          className={`mt-6 items-center rounded-btn bg-accent py-4 active:opacity-70 ${valid ? '' : 'opacity-40'}`}
        >
          {loading ? (
            <ActivityIndicator color={c.accentInk} />
          ) : (
            <Text className="font-bold text-title text-accent-ink">{mode === 'signIn' ? 'Войти' : 'Создать аккаунт'}</Text>
          )}
        </Pressable>

        <Text className="mt-6 text-center text-caption text-muted">
          Продолжая, ты соглашаешься с условиями использования. Приложение не заменяет консультацию врача.
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

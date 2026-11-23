/**
 * notifications.ts — локальные напоминания через Expo Notifications.
 *
 * Два вида уведомлений:
 *  • ЛОКАЛЬНЫЕ (здесь) — вода, еда, витамины, задачи расписания.
 *    Планируются на устройстве, работают без интернета и без сервера.
 *  • PUSH с сервера — мотивация, ИИ-инсайты, «ты не заполнил дневник».
 *    Для них сохраняем Expo push-token в таблицу push_tokens.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function requestPermissions(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Напоминания',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function registerPushToken(projectId: string) {
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  await supabase.from('push_tokens').upsert({ user_id: u.user.id, token, platform: Platform.OS });
}

export interface Reminder {
  id: string; // стабильный ключ: 'water-0', 'task-<uuid>'
  title: string;
  body: string;
  hour: number;
  minute: number;
  /** 1=Вс … 7=Сб (формат expo-notifications). Пусто = каждый день */
  weekdays?: number[];
}

/**
 * Планирует напоминание. identifier = наш id → повторный вызов
 * перезаписывает уведомление, а не создаёт дубль.
 */
export async function scheduleReminder(r: Reminder) {
  const content = { title: r.title, body: r.body, sound: false as const };
  if (!r.weekdays?.length) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content,
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: r.hour, minute: r.minute, channelId: 'reminders' },
    });
    return;
  }
  for (const weekday of r.weekdays) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${r.id}-${weekday}`,
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday,
        hour: r.hour,
        minute: r.minute,
        channelId: 'reminders',
      },
    });
  }
}

/** Напоминания о воде каждые N часов в «окне бодрствования» */
export async function scheduleWaterReminders(fromHour = 9, toHour = 21, everyHours = 2) {
  const phrases = [
    'Стакан воды — и метаболизм скажет спасибо 💧',
    'Пора попить воды',
    'Вода помогает не путать жажду с голодом',
  ];
  let i = 0;
  for (let h = fromHour; h <= toHour; h += everyHours) {
    await scheduleReminder({
      id: `water-${h}`,
      title: 'Вода',
      body: phrases[i++ % phrases.length],
      hour: h,
      minute: 0,
    });
  }
}

/** Синхронизация задач расписания (вызывать при изменении schedule_tasks) */
export async function syncScheduleReminders(
  tasks: { id: string; title: string; time_of_day: string; days_of_week: number[]; remind_before_min: number; is_active: boolean }[],
) {
  // Удаляем старые напоминания задач, остальные (вода) не трогаем
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all.filter((n) => n.identifier.startsWith('task-')).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );

  for (const t of tasks.filter((t) => t.is_active)) {
    const [hh, mm] = t.time_of_day.split(':').map(Number);
    const total = hh * 60 + mm - t.remind_before_min;
    const at = (total + 1440) % 1440;
    await scheduleReminder({
      id: `task-${t.id}`,
      title: t.title,
      body: t.remind_before_min ? `Через ${t.remind_before_min} мин` : 'Время!',
      hour: Math.floor(at / 60),
      minute: at % 60,
      // В БД ISO-дни 1=Пн..7=Вс → в expo 1=Вс..7=Сб
      weekdays: t.days_of_week.length === 7 ? undefined : t.days_of_week.map((d) => (d % 7) + 1),
    });
  }
}

/**
 * useCoach — состояние чата с ИИ-коучем.
 *
 *  • Демо: ответы по правилам (lib/coachDemo.ts) на реальных данных дневника,
 *    команда «запиши …» действительно добавляет запись.
 *  • Реальный режим: Edge Function ai-chat (GPT + function calling),
 *    история диалога в ai_messages, остаток бесплатных сообщений из ai_usage.
 *
 * Экран не знает, какой режим включён: API хука одинаковый.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { localDate } from '@/lib/date';
import { sumMacros } from '@/lib/nutrition';
import { createStore, DEMO, demoDiary, demoFoods, demoState } from '@/lib/demo';
import { demoReply, type ChatMsg } from '@/lib/coachDemo';
import { QuotaExceededError, sendChatMessage } from '@/services/ai';
import type { MealEntry } from '@/types/database';

export const FREE_CHAT_LIMIT = 10; // совпадает с FREE_LIMITS.chat в Edge Function

export interface CoachApi {
  messages: ChatMsg[];
  sending: boolean;
  remaining: number | null; // null — без лимита (Pro)
  send: (text: string) => Promise<void>;
}

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const WELCOME: ChatMsg = {
  id: 'welcome',
  role: 'assistant',
  text: 'Привет! Я твой ИИ-коуч по питанию 👋 Спроси, сколько осталось на сегодня, что приготовить на ужин, или скажи «запиши 150 г гречки» — я внесу это в дневник.',
};

export function useCoach(): CoachApi {
  return DEMO ? useCoachDemo() : useCoachLive();
}

// ─────────────────────────── Демо ───────────────────────────

const demoChat = createStore<ChatMsg[]>([WELCOME]);

function useCoachDemo(): CoachApi {
  const messages = useSyncExternalStore(demoChat.subscribe, demoChat.get);
  const [sending, setSending] = useState(false);
  const used = messages.filter((m) => m.role === 'user').length;

  async function send(text: string) {
    demoChat.update((p) => [...p, { id: newId(), role: 'user', text }]);
    if (used >= FREE_CHAT_LIMIT) {
      demoChat.update((p) => [...p, { id: newId(), role: 'assistant', text: 'Бесплатные сообщения на сегодня закончились. С Pro можно общаться без ограничений.', paywall: true }]);
      return;
    }
    setSending(true);
    await new Promise((r) => setTimeout(r, 700)); // имитация «думает…»

    const today = localDate();
    const todays = demoDiary.get().filter((e) => e.date === today);
    const reply = demoReply(text, { foods: demoFoods, consumed: sumMacros(todays), target: demoState.target, now: new Date() });

    if (reply.log) {
      const { food, grams, meal, macros } = reply.log;
      const entry: MealEntry = {
        id: newId(), user_id: 'demo', date: today, meal, food_id: food.id, recipe_id: null, photo_id: null,
        name_snapshot: food.name, grams, ...macros, source: 'ai_chat', created_at: '',
      };
      demoDiary.update((p) => [...p, entry]);
    }
    demoChat.update((p) => [...p, { id: newId(), role: 'assistant', text: reply.text, card: reply.card, logged: !!reply.log }]);
    setSending(false);
  }

  return { messages, sending, remaining: Math.max(0, FREE_CHAT_LIMIT - used), send };
}

// ─────────────────────────── Реальный ИИ ───────────────────────────

function useCoachLive(): CoachApi {
  const qc = useQueryClient();
  const [messages, setMessages] = useState<ChatMsg[]>([WELCOME]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [sending, setSending] = useState(false);

  // Последний диалог: продолжаем его, а не начинаем с нуля
  const history = useQuery({
    queryKey: ['coach-history'],
    queryFn: async () => {
      const { data: conv } = await supabase.from('ai_conversations').select('id').order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (!conv) return null;
      const { data: msgs } = await supabase.from('ai_messages').select('id, role, content, meta')
        .eq('conversation_id', conv.id).in('role', ['user', 'assistant']).order('created_at').limit(50);
      return { id: conv.id as string, msgs: msgs ?? [] };
    },
  });
  useEffect(() => {
    if (!history.data) return;
    setConversationId(history.data.id);
    setMessages([WELCOME, ...history.data.msgs.map((m) => ({
      id: String(m.id), role: m.role as ChatMsg['role'], text: m.content ?? '', logged: !!m.meta?.diaryChanged,
    }))]);
  }, [history.data]);

  // Остаток бесплатных сообщений на сегодня
  const quota = useQuery({
    queryKey: ['coach-quota', localDate()],
    queryFn: async () => {
      const [{ data: profile }, { data: usage }] = await Promise.all([
        supabase.from('profiles').select('plan').single(),
        supabase.from('ai_usage').select('count').eq('feature', 'chat').eq('date', localDate()).maybeSingle(),
      ]);
      if (profile?.plan === 'pro') return null;
      return Math.max(0, FREE_CHAT_LIMIT - (usage?.count ?? 0));
    },
  });

  async function send(text: string) {
    setMessages((p) => [...p, { id: newId(), role: 'user', text }]);
    setSending(true);
    try {
      const r = await sendChatMessage(text, conversationId);
      setConversationId(r.conversationId);
      setMessages((p) => [...p, { id: newId(), role: 'assistant', text: r.reply, logged: r.diaryChanged }]);
      if (r.diaryChanged) qc.invalidateQueries({ queryKey: ['diary'] }); // ИИ записал еду — обновим дневник
    } catch (e) {
      const paywall = e instanceof QuotaExceededError;
      setMessages((p) => [...p, {
        id: newId(), role: 'assistant', paywall,
        text: paywall ? 'Бесплатные сообщения на сегодня закончились. С Pro можно общаться без ограничений.' : 'Не удалось получить ответ. Проверь интернет и попробуй ещё раз.',
      }]);
    } finally {
      setSending(false);
      qc.invalidateQueries({ queryKey: ['coach-quota'] });
    }
  }

  return { messages, sending, remaining: quota.data === undefined ? FREE_CHAT_LIMIT : quota.data, send };
}

/**
 * TaskSheet — шторка создания/редактирования задачи распорядка.
 *
 * Поля: название, категория (иконка), время ЧЧ:ММ, дни недели, напоминание.
 * Время вводится текстом с проверкой (normalizeTime): нативный time-picker
 * в браузере не работает, а «8:30» печатается быстрее, чем крутить барабан.
 */
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { normalizeTime } from '@/lib/schedule';
import type { TaskDraft } from '@/hooks/useSchedule';
import type { ScheduleTask } from '@/types/database';

export const CATEGORIES: { key: string; icon: string; label: string }[] = [
  { key: 'meal', icon: '🍽', label: 'Еда' },
  { key: 'workout', icon: '🏋️', label: 'Спорт' },
  { key: 'water', icon: '💧', label: 'Вода' },
  { key: 'vitamins', icon: '💊', label: 'Витамины' },
  { key: 'sleep', icon: '🌙', label: 'Сон' },
  { key: 'other', icon: '📌', label: 'Другое' },
];
export const CATEGORY_ICON = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.icon]));

const DAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const REMIND = [0, 5, 15, 30];

interface Props {
  visible: boolean;
  task: ScheduleTask | null; // null — новая задача
  onClose: () => void;
  onSave: (draft: TaskDraft) => void;
  onDelete: (id: string) => void;
}

export function TaskSheet({ visible, task, onClose, onSave, onDelete }: Props) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('other');
  const [time, setTime] = useState('');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [remind, setRemind] = useState(0);

  // При открытии — заполняем поля из задачи или значениями по умолчанию
  useEffect(() => {
    if (!visible) return;
    setTitle(task?.title ?? '');
    setCategory(task?.category ?? 'other');
    setTime(task?.time_of_day.slice(0, 5) ?? '');
    setDays(task?.days_of_week ?? [1, 2, 3, 4, 5, 6, 7]);
    setRemind(task?.remind_before_min ?? 0);
  }, [visible, task]);

  if (!visible) return null;

  const normTime = normalizeTime(time);
  const errors = [!title.trim() && 'название', !normTime && 'время ЧЧ:ММ', !days.length && 'хотя бы один день'].filter(Boolean);
  const valid = errors.length === 0;

  const toggleDay = (d: number) => setDays((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d].sort()));

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/40" onPress={onClose} accessibilityLabel="Закрыть" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View className="max-h-[640px] rounded-t-[28px] bg-surface px-5 pb-8 pt-3">
          <View className="mb-4 h-1.5 w-10 self-center rounded-full bg-surface-2" />
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text className="font-bold text-h2 text-text">{task ? 'Изменить задачу' : 'Новая задача'}</Text>

            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Например: Прогулка 30 минут"
              placeholderTextColor="#9A9D94"
              accessibilityLabel="Название задачи"
              className="mt-4 rounded-btn bg-surface-2 px-4 py-3.5 text-body text-text"
            />

            <Label>Категория</Label>
            <View className="flex-row flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <Chip key={c.key} active={category === c.key} onPress={() => setCategory(c.key)} label={`${c.icon} ${c.label}`} />
              ))}
            </View>

            <Label>Время</Label>
            <TextInput
              value={time}
              onChangeText={setTime}
              placeholder="08:30"
              placeholderTextColor="#9A9D94"
              keyboardType="numbers-and-punctuation"
              accessibilityLabel="Время задачи"
              className={`w-28 rounded-btn bg-surface-2 px-4 py-3 text-center font-bold text-title text-text ${time && !normTime ? 'border-2 border-danger' : ''}`}
            />

            <Label>Повтор</Label>
            <View className="flex-row gap-1.5">
              {DAY_NAMES.map((n, i) => (
                <Pressable
                  key={n}
                  onPress={() => toggleDay(i + 1)}
                  accessibilityLabel={`День ${n}`}
                  className={`h-10 flex-1 items-center justify-center rounded-full ${days.includes(i + 1) ? 'bg-accent' : 'bg-surface-2'}`}
                >
                  <Text className={`font-semibold text-caption ${days.includes(i + 1) ? 'text-accent-ink' : 'text-text'}`}>{n}</Text>
                </Pressable>
              ))}
            </View>
            <View className="mt-2 flex-row gap-2">
              <Chip label="Каждый день" active={days.length === 7} onPress={() => setDays([1, 2, 3, 4, 5, 6, 7])} />
              <Chip label="Будни" active={days.join() === '1,2,3,4,5'} onPress={() => setDays([1, 2, 3, 4, 5])} />
              <Chip label="Выходные" active={days.join() === '6,7'} onPress={() => setDays([6, 7])} />
            </View>

            <Label>Напомнить</Label>
            <View className="flex-row flex-wrap gap-2">
              {REMIND.map((m) => (
                <Chip key={m} label={m === 0 ? 'В момент' : `За ${m} мин`} active={remind === m} onPress={() => setRemind(m)} />
              ))}
            </View>

            {!valid && (title || time) ? <Text className="mt-3 text-caption text-danger">Заполни: {errors.join(', ')}</Text> : null}

            <Pressable
              disabled={!valid}
              onPress={() =>
                onSave({
                  id: task?.id, title: title.trim(), category, time_of_day: normTime!,
                  days_of_week: days, one_off_date: null, remind_before_min: remind,
                })
              }
              className={`mt-5 items-center rounded-btn bg-accent py-4 active:opacity-70 ${valid ? '' : 'opacity-40'}`}
            >
              <Text className="font-bold text-title text-accent-ink">Сохранить</Text>
            </Pressable>
            {task && (
              <Pressable onPress={() => onDelete(task.id)} className="mt-3 items-center py-3">
                <Text className="font-semibold text-body text-danger">Удалить задачу</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <Text className="mb-2 mt-5 font-bold text-caption uppercase text-muted">{children}</Text>;
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className={`rounded-full px-3.5 py-2 ${active ? 'bg-accent' : 'bg-surface-2'}`}>
      <Text className={`font-semibold text-caption ${active ? 'text-accent-ink' : 'text-text'}`}>{label}</Text>
    </Pressable>
  );
}

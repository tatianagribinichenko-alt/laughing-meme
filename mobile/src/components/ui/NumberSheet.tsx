/**
 * NumberSheet — универсальная шторка «введи число» (шаги, часы сна, вес).
 * Быстрые значения (presets) экономят ввод с клавиатуры.
 */
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';

interface Props {
  visible: boolean;
  title: string;
  unit: string;
  initial: number;
  presets?: number[];
  onClose: () => void;
  onSave: (value: number) => void;
}

export function NumberSheet({ visible, title, unit, initial, presets = [], onClose, onSave }: Props) {
  const [text, setText] = useState(String(initial));
  useEffect(() => {
    if (visible) setText(String(initial));
  }, [visible, initial]);

  if (!visible) return null;
  const value = Number(text.replace(',', '.').replace(/\s/g, ''));
  const valid = Number.isFinite(value) && value >= 0;

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/40" onPress={onClose} accessibilityLabel="Закрыть" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View className="rounded-t-[28px] bg-surface px-5 pb-8 pt-3">
          <View className="mb-4 h-1.5 w-10 self-center rounded-full bg-surface-2" />
          <Text className="font-bold text-h2 text-text">{title}</Text>

          <View className="mt-4 flex-row items-end gap-2">
            <TextInput
              value={text}
              onChangeText={setText}
              keyboardType="decimal-pad"
              selectTextOnFocus
              accessibilityLabel={title}
              className="w-40 border-b-2 border-accent font-extrabold text-display text-text"
            />
            <Text className="mb-2 text-h2 text-muted">{unit}</Text>
          </View>

          {presets.length > 0 && (
            <View className="mt-4 flex-row flex-wrap gap-2">
              {presets.map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setText(String(p))}
                  className={`rounded-full px-3.5 py-2 ${value === p ? 'bg-accent' : 'bg-surface-2'}`}
                >
                  <Text className={`font-semibold text-caption ${value === p ? 'text-accent-ink' : 'text-text'}`}>
                    {p.toLocaleString('ru-RU')}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <Pressable
            disabled={!valid}
            onPress={() => onSave(value)}
            className={`mt-5 items-center rounded-btn bg-accent py-4 active:opacity-70 ${valid ? '' : 'opacity-40'}`}
          >
            <Text className="font-bold text-title text-accent-ink">Сохранить</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * store.ts — минимальное общее хранилище (одно значение на всё приложение).
 * Экраны подписываются через useSyncExternalStore и перерисовываются при update().
 * Используется демо-режимом и флагом онбординга.
 */
export function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    update(fn: (prev: T) => T) {
      value = fn(value); // новый объект/массив → React увидит изменение
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

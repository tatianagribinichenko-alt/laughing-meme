/** authErrors.ts — понятные сообщения вместо англоязычных ошибок Supabase Auth */

export function authErrorText(message: string | undefined): string {
  const m = (message ?? '').toLowerCase();
  if (m.includes('invalid login credentials')) return 'Неверная почта или пароль';
  if (m.includes('email not confirmed')) return 'Почта не подтверждена — открой ссылку из письма и войди снова';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Такой аккаунт уже есть — войди';
  if (m.includes('password should be at least')) return 'Пароль должен быть не короче 6 символов';
  if (m.includes('unable to validate email') || m.includes('invalid email')) return 'Проверь адрес почты';
  if (m.includes('rate limit') || m.includes('too many')) return 'Слишком много попыток — подожди минуту';
  if (m.includes('network') || m.includes('fetch')) return 'Нет соединения с сервером — проверь интернет';
  return 'Что-то пошло не так. Попробуй ещё раз';
}

/** Простая проверка формата почты до отправки на сервер */
export function isEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
}

/**
 * session.ts — пройден ли онбординг.
 * undefined — ещё не загрузили профиль (маршрутизация ждёт),
 * true/false — известно. Онбординг ставит true перед переходом в приложение,
 * иначе корневой layout увидел бы старое false и вернул бы на онбординг.
 */
import { createStore } from './store';

export const onboardedStore = createStore<boolean | undefined>(undefined);

/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authErrorText, isEmail } from './authErrors';

test('ошибки входа переводятся на русский', () => {
  assert.equal(authErrorText('Invalid login credentials'), 'Неверная почта или пароль');
  assert.match(authErrorText('Email not confirmed'), /не подтверждена/);
  assert.match(authErrorText('User already registered'), /уже есть/);
  assert.match(authErrorText('Password should be at least 6 characters.'), /6 символов/);
  assert.match(authErrorText('something odd'), /Попробуй ещё раз/);
});

test('проверка почты', () => {
  assert.equal(isEmail('anna@mail.ru'), true);
  assert.equal(isEmail(' anna@mail.ru '), true);
  assert.equal(isEmail('anna@mail'), false);
  assert.equal(isEmail('anna mail.ru'), false);
});

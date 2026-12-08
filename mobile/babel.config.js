// NativeWind v4: jsxImportSource превращает className в стили.
// Плагин worklets (Reanimated 4) подключается автоматически через babel-preset-expo.
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
  };
};

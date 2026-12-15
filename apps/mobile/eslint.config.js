// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    // Generated folders.
    ignores: ['dist/*', '.expo/*', 'android/*', 'ios/*'],
  },
  {
    // Build-time config and Expo config plugins run in Node.
    files: ['app.config.js', 'plugins/**/*.js', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    // Firebase is loaded lazily with require() so a build without google-services.json never
    // touches its native modules (see app.config.js).
    files: ['src/state/Account.tsx', 'src/state/Inbox.tsx', 'src/state/PartnerNotifications.tsx', 'src/app/_layout.tsx', 'src/components/GmailSettings.tsx'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // TypeScript already checks imports; this rule misreads some packages' type-only exports.
    rules: { 'import/namespace': 'off' },
  },
]);

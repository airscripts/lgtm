// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import astroPlugin from 'eslint-plugin-astro';
import reactHooksPlugin from 'eslint-plugin-react-hooks';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astroPlugin.configs.recommended,

  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooksPlugin },
    rules: { ...reactHooksPlugin.configs.recommended.rules },
  },

  {
    rules: {
      'no-console': 'warn',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
    },
  },

  {
    files: ['action/**/*.js'],

    // A workflow shows what the action prints.
    rules: { 'no-console': 'off' },

    languageOptions: {
      globals: {
        AbortSignal: 'readonly',
        URL: 'readonly',
        console: 'readonly',
        fetch: 'readonly',
        process: 'readonly',
      },
    },
  },

  {
    files: ['extension/src/**/*.js'],
    rules: {
      'no-redeclare': ['error', { builtinGlobals: false }],
      '@typescript-eslint/no-unused-vars': ['error', { vars: 'local' }],
    },

    // The files share one scope, in the order of the manifest.
    languageOptions: {
      sourceType: 'script',

      globals: {
        ENTRIES: 'readonly',
        RARITY_WEIGHTS: 'readonly',
        choose: 'readonly',
        editorOf: 'readonly',
        rowOf: 'readonly',
        findFields: 'readonly',
        isPullRequest: 'readonly',
        pickAnother: 'readonly',
        Event: 'readonly',
        MutationObserver: 'readonly',
        Option: 'readonly',
        document: 'readonly',
        location: 'readonly',
        setTimeout: 'readonly',
      },
    },
  },

  {
    files: ['extension/build.js'],
    rules: { 'no-console': 'off' },
    languageOptions: { globals: { Buffer: 'readonly', URL: 'readonly', console: 'readonly', process: 'readonly' } },
  },

  {
    ignores: ['dist/', 'extension/dist/', '.vercel/', '.astro/', 'node_modules/'],
  },
);

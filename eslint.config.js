// Google TypeScript Style (gts), plus stricter rules for types.
import {defineConfig} from 'eslint/config';
import globals from 'globals';
import gts from 'gts';

export default defineConfig([
  {
    ignores: [
      'dist/**',
      'build/**',
      'coverage/**',
      '.cache/**',
      '.claude/**',
      // Astro generates the types these files need.
      'src/docs/.astro/**',
      'src/docs/content.config.ts',
    ],
  },
  ...gts,
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    languageOptions: {
      sourceType: 'module',
      globals: {...globals.node, Bun: 'readonly'},
    },
    rules: {
      eqeqeq: ['error', 'always'],
      // Bun resolves `bun:` modules; these Node rules cannot.
      'n/no-missing-import': 'off',
      'n/no-unpublished-import': 'off',
      'n/no-extraneous-import': 'off',
      'n/no-unsupported-features/node-builtins': 'off',
      'n/no-process-exit': 'off',
      'n/hashbang': 'off',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {argsIgnorePattern: '^_', varsIgnorePattern: '^_'},
      ],
    },
  },
]);

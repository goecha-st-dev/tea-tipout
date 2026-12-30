// Candidate configuration for read-only diagnostics. Do not enforce yet.
// Copied into the isolated tooling directory by the diagnostic workflow.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import globals from 'globals';
import prettier from 'eslint-config-prettier/flat';

const tsFiles = ['**/*.{ts,tsx}'];
const jsxFiles = ['src/**/*.{jsx,tsx}'];
const reactFiles = ['src/**/*.{js,jsx,ts,tsx}'];
export default [
  { ignores: ['**/node_modules/**', '**/dist/**', '**/coverage/**', '**/vendor/**',
    'qa-artifacts/**', 'qa/test-results/**', 'qa/playwright-report/**',
    'qa/results.json', 'qa/synthetic-service.json', '**/*.tsbuildinfo'] },
  { ...js.configs.recommended, files: ['**/*.{js,mjs,cjs,jsx}'] },
  { files: ['**/*.{js,mjs,cjs}'], languageOptions: { globals: globals.node } },
  { files: ['src/**/*.{js,jsx,ts,tsx}'], languageOptions: { globals: globals.browser } },
  { files: ['vite.config.ts'], languageOptions: { globals: globals.node } },
  // Playwright callbacks execute in the browser, while the test harness is Node.
  { files: ['qa/e2e/**/*.mjs', 'qa/baseline-browser.mjs', 'scripts/check-support-layout.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  ...tseslint.configs.recommended.map(entry => ({ ...entry, files: tsFiles })),
  { files: tsFiles, rules: {
    // The existing strict TypeScript compiler owns unused variables and undefined names.
    '@typescript-eslint/no-unused-vars': 'off',
    'no-undef': 'off',
    '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports', fixStyle: 'inline-type-imports' }],
  } },
  { files: jsxFiles, languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { 'jsx-a11y': jsxA11y }, rules: { ...jsxA11y.flatConfigs.recommended.rules,
      // Domain role props on custom components are not DOM aria roles.
      'jsx-a11y/aria-role': ['error', { ignoreNonDOM: true }],
    },
  },
  { files: reactFiles, plugins: { 'react-hooks': reactHooks }, rules: {
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'error',
  } },
  // Audit compiler-related React rules separately before deciding which to enforce.
  prettier,
];

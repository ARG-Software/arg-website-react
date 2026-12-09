const js = require('@eslint/js');
const reactPlugin = require('eslint-plugin-react');
const reactHooks = require('eslint-plugin-react-hooks');
const prettierPlugin = require('eslint-plugin-prettier');
const globals = require('globals');
const tseslint = require('typescript-eslint');

module.exports = [
  {
    files: ['**/*.{js,jsx}'],
    ignores: ['node_modules/**', 'dist/**', '*.config.*'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    plugins: {
      react: reactPlugin,
      'react-hooks': reactHooks,
      prettier: prettierPlugin,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...reactPlugin.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
       'react/react-in-jsx-scope': 'off',
       'react/prop-types': 'off',
       'react/no-unescaped-entities': 'off',
       'react/no-unknown-property': ['error', { ignore: ['fs-numbercount-element', 'fs-numbercount-start', 'fs-numbercount-end', 'validate'] }],
       'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
       'prettier/prettier': ['error', { singleQuote: true, semi: true }],
       'no-restricted-imports': [
         'error',
         {
           paths: [
             {
               name: '@hooks',
               message: 'Import from the leaf module, e.g. @hooks/useScrollAnimations.',
             },
             {
               name: '@components',
               message: 'Import from the leaf module, e.g. @components/navigation/Navbar.',
             },
             {
               name: '@constants',
               message: 'Import from the leaf module, e.g. @constants/config.',
             },
           ],
         },
       ],
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
  },
  ...tseslint.configs.recommended.map(config => ({
    ...config,
    files: [
      'src/backend/{admin,maintenance,mcp,rag,shared,tlsprobe}/**/*.ts',
      'tests/src/backend/{admin,maintenance,mcp,rag,shared,tlsprobe}/**/*.ts',
    ],
    ignores: ['node_modules/**', 'dist/**'],
    rules: {
      ...config.rules,
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  })),
];

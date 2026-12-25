import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

function downgradeRecommendedToWarn(recommendedRules) {
  const rules = {};
  for (const [ruleName, ruleValue] of Object.entries(recommendedRules)) {
    if (Array.isArray(ruleValue)) {
      rules[ruleName] = ['warn', ...ruleValue.slice(1)];
    } else if (ruleValue === 'error' || ruleValue === 2) {
      rules[ruleName] = 'warn';
    } else {
      rules[ruleName] = ruleValue;
    }
  }
  return rules;
}

const sharedRules = {
  ...downgradeRecommendedToWarn(js.configs.recommended.rules),
  'no-console': ['warn', { allow: ['error'] }],
  'no-var': 'warn',
  eqeqeq: ['warn', 'always'],
  'no-unused-vars': 'warn',
  'no-nested-ternary': 'warn',
  'no-eval': 'error',
  'no-implied-eval': 'error',
  'no-new-func': 'error',
  'no-undef': 'error',
};

export default [
  {
    ignores: [
      'node_modules/',
      'server/node_modules/',
      'client/node_modules/',
      'client/dist/',
      'server/coverage/',
      'coverage/',
    ],
  },
  {
    files: ['server/**/*.js', '.github/scripts/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        ...globals.node,
      },
    },
    rules: sharedRules,
  },
  {
    files: ['server/__tests__/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
  },
  {
    files: ['client/**/*.{js,jsx}'],
    languageOptions: {
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.browser,
        ...globals.es2022,
      },
    },
    rules: sharedRules,
  },
  {
    files: ['client/vite.config.js'],
    languageOptions: {
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
  },
  {
    files: ['eslint.config.mjs'],
    languageOptions: {
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
    rules: sharedRules,
  },
  prettier,
];

import js from '@eslint/js';
import globals from 'globals';

const keepOut = (...folders) => ({
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        {
          group: folders.map((f) => `**/${f}/**`),
          message: 'See "How the code is laid out" in README.md.',
        },
      ],
    },
  ],
});

export default [
  { ignores: ['playwright-report/', 'test-results/'] },
  js.configs.recommended,
  {
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-unused-vars': ['error', { ignoreRestSiblings: true }],
      'no-var': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
    },
  },
  {
    files: ['js/**/*.js'],
    languageOptions: { globals: globals.browser },
    // Keeps each function short enough to follow. If one of these fails, split the function up
    rules: {
      complexity: ['error', 20],
      'max-depth': ['error', 4],
      'max-lines-per-function': ['error', { max: 70, skipBlankLines: true, skipComments: true }],
      'no-shadow': 'error',
    },
  },
  { files: ['js/lib/**/*.js'], rules: keepOut('ui', 'scan', 'services') },
  { files: ['js/services/**/*.js'], rules: keepOut('ui', 'scan') },
  {
    files: ['tests/**/*.js', 'demo/**/*.js', 'specification/**/*.js', '*.config.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, fake: 'readonly' } },
  },
];

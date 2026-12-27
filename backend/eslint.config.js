import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.configs.recommended.concat([
  {
    files: ['**/*.ts'],
    rules: {
      ...js.configs.recommended.rules,
      'no-undef': 'off',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': 'error',
    },
  },
]);

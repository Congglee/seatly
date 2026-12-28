import { dirname } from 'path'
import { fileURLToPath } from 'url'
import { FlatCompat } from '@eslint/eslintrc'
import multilineObject from '../../eslint-rules/multiline-object.mjs'
import noBlankLinesInObject from '../../eslint-rules/no-blank-lines-in-object.mjs'
import noVietnameseComments from '../../eslint-rules/no-vietnamese-comments.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const compat = new FlatCompat({
  baseDirectory: __dirname,
})

const eslintConfig = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    ignores: ['node_modules/**', '.next/**', 'out/**', 'build/**', 'next-env.d.ts'],
  },
  {
    plugins: {
      local: {
        rules: {
          'multiline-object': multilineObject,
          'no-blank-lines-in-object': noBlankLinesInObject,
          'no-vietnamese-comments': noVietnameseComments,
        },
      },
    },
    rules: {
      'local/multiline-object': 'error',
      'local/no-blank-lines-in-object': 'error',
      'local/no-vietnamese-comments': 'error',
    },
  },
]

export default eslintConfig

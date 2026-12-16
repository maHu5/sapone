import js from '@eslint/js'
import globals from 'globals'
import pluginReact from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig } from 'eslint/config'

export default defineConfig([
    {
        ignores: ['build/**', 'dist/**', 'coverage/**']
    },
    {
        files: ['**/*.{js,mjs,cjs,jsx}'],
        plugins: { js },
        extends: ['js/recommended'],
        languageOptions: {
            globals: { ...globals.browser, ...globals.node }
        }
    },
    {
        ...pluginReact.configs.flat.recommended,
        settings: {
            react: {
                version: 'detect'
            }
        }
    },
    {
        // rules of hooks: hooks only at the top level, complete dependency arrays
        files: ['**/*.{js,jsx}'],
        plugins: { 'react-hooks': reactHooks },
        rules: {
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn'
        }
    },
    {
        // Fast Refresh (npm run dev) only works if a .jsx file exports nothing but components
        files: ['**/*.jsx'],
        plugins: { 'react-refresh': reactRefresh },
        rules: {
            'react-refresh/only-export-components': ['warn', { allowConstantExport: true }]
        }
    }
])

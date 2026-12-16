import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

// https://vite.dev/config/
export default defineConfig({
    base: './',
    // build info, shown in the footer so you can see which version is live
    define: {
        'import.meta.env.VITE_APP_VERSION': JSON.stringify(pkg.version),
        'import.meta.env.VITE_BUILD_TIME': JSON.stringify(new Date().toISOString()),
        // GITHUB_SHA is set automatically in GitHub Actions
        'import.meta.env.VITE_COMMIT': JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) ?? 'dev')
    },
    build: {
        outDir: './build'
    },
    server: {
        allowedHosts: true,
        host: '0.0.0.0',
        port: 5174
    },
    plugins: [react()],
    test: {
        // support `describe`, `test` etc. globally,
        // so you don't need to import them every time
        globals: true,
        // run tests in jsdom environment
        environment: 'jsdom',
        // global test setup
        setupFiles: './tests/setup.js',
        // npm run coverage
        coverage: {
            provider: 'v8',
            include: ['src/**/*.{js,jsx}'],
            exclude: ['src/**/*.test.{js,jsx}', 'src/main.jsx'],
            reporter: ['text', 'html']
        }
    }
})

import { defineConfig } from 'vitest/config'

export default defineConfig({ test: {
    // Sayfalar derleme çıktısı aramadan üretilsin.
    env: { NODE_ENV: 'development' }, setupFiles: 'test/setup.ts', testTimeout: 15_000, hookTimeout: 20_000 } })

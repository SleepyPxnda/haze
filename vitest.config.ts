import { defineConfig } from 'vitest/config'

export default defineConfig({
  tsconfig: new URL('./tsconfig.vitest.json', import.meta.url).pathname,
  resolve: {
    alias: {
      '#shared': new URL('./shared', import.meta.url).pathname,
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})

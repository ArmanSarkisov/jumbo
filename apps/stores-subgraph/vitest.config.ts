import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: [
        'src/config.ts',
        'src/domain/**/*.ts',
        'src/graphql/resolvers.ts',
        'src/graphql/security.ts',
        'src/graphql/server.ts',
      ],
    },
  },
})

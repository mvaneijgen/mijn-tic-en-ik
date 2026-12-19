import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  workers: 1,
  webServer: {
    command: 'wrangler d1 migrations apply DB --local --persist-to .wrangler/e2e && wrangler dev --var MODERATOR_EMAIL:test@example.org --persist-to .wrangler/e2e --port 8896',
    url: 'http://localhost:8896/api/tics',
  },
  use: {
    baseURL: 'http://localhost:8896',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
})

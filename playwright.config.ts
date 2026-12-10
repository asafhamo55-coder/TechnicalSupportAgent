import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:3200' },
  webServer: {
    command: 'pnpm dev --port 3200',
    url: 'http://localhost:3200/he/login',
    reuseExistingServer: false,
    env: { E2E_BYPASS_AUTH: '1' },
    timeout: 120_000,
  },
})

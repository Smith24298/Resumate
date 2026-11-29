import { defineConfig, devices } from '@playwright/test'
import { config as loadEnv } from 'dotenv'
import { fileURLToPath } from 'node:url'

loadEnv({ path: fileURLToPath(new URL('../../backend/.env', import.meta.url)) })

const testDatabaseUrl = process.env.TEST_DATABASE_URL
if (!testDatabaseUrl) {
  throw new Error('TEST_DATABASE_URL must be configured for E2E tests')
}

const isCI = Boolean(process.env.CI)
const backendCommand = isCI
  ? 'cd ../../backend && python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --log-level warning'
  : 'cd ../../backend && .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --log-level warning'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI ? 'github' : 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: backendCommand,
      url: 'http://127.0.0.1:8000/api/v1/health',
      reuseExistingServer: !isCI,
      timeout: 120_000,
      env: { DATABASE_URL: testDatabaseUrl },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5173',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: !isCI,
      timeout: 120_000,
    },
  ],
})

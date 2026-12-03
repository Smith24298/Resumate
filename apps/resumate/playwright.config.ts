import { existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

const currentDir = dirname(fileURLToPath(import.meta.url))
// Playwright clears `test-results/` before a run, so keep the database in a
// separate ignored cache directory that survives server startup.
const e2eDataDir = resolve(currentDir, 'node_modules/.cache/resumate-e2e')
mkdirSync(e2eDataDir, { recursive: true })

const databasePath = resolve(e2eDataDir, 'e2e.db')
const databaseUrl = `sqlite:///${databasePath}`
const frontendUrl = 'http://127.0.0.1:4173'
const backendUrl = 'http://127.0.0.1:8011'
const backendDir = resolve(currentDir, '../../backend')
const localBackendPython = resolve(backendDir, '.venv/bin/python')
const backendPython = existsSync(localBackendPython) ? localBackendPython : 'python'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: frontendUrl,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    ...devices['Desktop Chrome'],
  },
  webServer: [
    {
      command: `${backendPython} tests/e2e_server.py`,
      cwd: backendDir,
      url: `${backendUrl}/health`,
      env: {
        APP_ENV: 'development',
        DEBUG: 'false',
        API_PREFIX: '/api/v1',
        DATABASE_URL: databaseUrl,
        REDIS_URL: 'redis://127.0.0.1:6380/0',
        JWT_SECRET_KEY: 'playwright-e2e-only-secret-not-for-production',
        LATEX_USE_DOCKER: 'true',
        LATEX_DOCKER_IMAGE: 'texlive/texlive:latest',
        LATEX_ENGINE: 'pdflatex',
      },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
      cwd: currentDir,
      url: frontendUrl,
      env: {
        VITE_API_PROXY_TARGET: backendUrl,
      },
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: 'pipe',
      stderr: 'pipe',
    },
  ],
})

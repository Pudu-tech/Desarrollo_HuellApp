import { defineConfig, devices } from '@playwright/test'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const credentialsFile = new URL('./.env.playwright.local', import.meta.url)
if (existsSync(credentialsFile)) process.loadEnvFile(fileURLToPath(credentialsFile))

const baseURL = 'http://localhost:5173'
const isCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  forbidOnly: isCI,
  retries: isCI && process.env.TEST_QA_WRITES !== '1' ? 2 : 0,
  // Evita que un cierre de sesión global invalide otra prueba con la misma cuenta QA.
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'Microsoft Edge',
      use: {
        ...devices['Desktop Edge'],
        channel: 'msedge',
      },
    },
  ],
  webServer: {
    command: 'npm run dev -- --host localhost --port 5173 --strictPort',
    url: baseURL,
    reuseExistingServer: !isCI,
  },
})

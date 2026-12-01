import { test as base, expect } from '@playwright/test'
import { submitLogin } from '../helpers/auth.js'
import { qaDate, qaName } from '../helpers/assignments.js'

export type Role = 'DIRECTIVA' | 'COORDINADOR' | 'MONITOR' | 'SUPERADMIN'

export function requireEnv(name: string): string {
  const value = process.env[name]
  base.skip(!value?.trim(), 'Falta configurar ' + name + '.')
  if (!value?.trim()) throw new Error('Falta configurar ' + name + '.')
  return value
}

export function requireWrites() {
  base.skip(process.env.TEST_QA_WRITES !== '1', 'Requiere TEST_QA_WRITES=1 y una base aislada de QA.')
}

export function account(role: Role) {
  return {
    email: requireEnv('TEST_' + role + '_EMAIL'),
    password: requireEnv('TEST_' + role + '_PASSWORD'),
  }
}

export function assignmentData(caseId: string, offset: number, monitor?: string) {
  requireWrites()
  return {
    name: qaName(caseId),
    date: qaDate(requireEnv('TEST_QA_DATE'), offset + 14 * base.info().retry),
    monitor: monitor ?? requireEnv('TEST_QA_MONITOR_NAME'),
  }
}

export function seededAssignment(variable: string) {
  requireWrites()
  const id = requireEnv(variable)
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) {
    throw new Error(variable + ' debe contener un UUID de una instancia QA.')
  }
  return id
}

export const test = base.extend<{ loginAs: (role: Role) => Promise<void> }>({
  loginAs: async ({ page }, provide) => {
    await provide(async (role) => {
      const { email, password } = account(role)
      await submitLogin(page, email, password)
      await expect(page).toHaveURL(role === 'MONITOR' ? '/app/monitor' : '/app/inicio')
      await expect(page.getByRole('complementary').getByText(role, { exact: true })).toBeVisible()
    })
  },
})

export { expect }

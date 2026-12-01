import { account, assignmentData, expect, requireEnv, requireWrites, test } from '../fixtures/huellapp.js'
import { openCreatedDetail } from '../helpers/assignments.js'
import { logout } from '../helpers/auth.js'

test('MON-01 - Monitor ve solo sus instancias', async ({ page, loginAs }) => {
  requireWrites()
  const own = assignmentData('MON-01-propia', 7)
  const other = assignmentData('MON-01-ajena', 8, requireEnv('TEST_QA_REPLACEMENT_NAME'))
  expect(other.monitor).not.toBe(own.monitor)
  account('MONITOR')
  await loginAs('DIRECTIVA')
  await openCreatedDetail(page, own)
  const ownId = new URL(page.url()).pathname.split('/').pop()!
  await openCreatedDetail(page, other)
  const otherId = new URL(page.url()).pathname.split('/').pop()!
  await logout(page)
  await loginAs('MONITOR')
  await page.goto('/app/monitor/asignaciones')
  const ownRow = page.getByRole('row').filter({ has: page.getByRole('cell', { name: own.name, exact: true }) })
  await expect(ownRow.getByRole('link', { name: 'Ver instancia' })).toHaveAttribute('href', '/app/monitor/asignaciones/' + ownId)
  await expect(page.getByRole('cell', { name: other.name, exact: true })).toHaveCount(0)

  const denied = page.waitForResponse((response) => new URL(response.url()).pathname === '/mi-participacion/' + otherId)
  await page.goto('/app/monitor/asignaciones/' + otherId)
  expect([403, 404]).toContain((await denied).status())
  await expect(page.getByRole('alert')).toBeVisible()
})

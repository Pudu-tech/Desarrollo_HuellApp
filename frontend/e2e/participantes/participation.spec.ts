import { account, assignmentData, expect, requireEnv, test } from '../fixtures/huellapp.js'
import { confirm, openCreatedDetail } from '../helpers/assignments.js'
import { logout } from '../helpers/auth.js'

test('PAR-02 - Aceptar participación', async ({ page, loginAs }) => {
  const data = assignmentData('PAR-02', 5)
  account('MONITOR')
  await loginAs('DIRECTIVA')
  await openCreatedDetail(page, data)
  const id = new URL(page.url()).pathname.split('/').pop()!
  await logout(page)
  await loginAs('MONITOR')
  await page.goto('/app/monitor/asignaciones/' + id)
  await expect(page.getByText(data.name, { exact: true })).toBeVisible()
  await page.getByLabel('Respuesta', { exact: true }).selectOption({ label: 'Aceptar participación' })
  await page.getByRole('button', { name: 'Confirmar respuesta', exact: true }).click()
  await confirm(page, '¿Aceptar participación?', 'Sí, aceptar')
  const accepted = page.getByText('Ya aceptaste esta instancia. No necesitas responder desde otro canal.', { exact: true })
  await expect(accepted).toBeVisible()
  await page.reload()
  await expect(accepted).toBeVisible()
})

test('PAR-05 - Cambiar participante', async ({ page, loginAs }) => {
  const data = assignmentData('PAR-05', 6)
  const replacement = requireEnv('TEST_QA_REPLACEMENT_NAME')
  await loginAs('DIRECTIVA')
  await openCreatedDetail(page, data)
  const originalRow = page.getByRole('row').filter({ has: page.getByRole('cell', { name: data.monitor, exact: true }) })
  await originalRow.getByRole('button', { name: 'Cambiar participante', exact: true }).click()
  await page.getByLabel('Nuevo participante', { exact: true }).selectOption({ label: replacement })
  await page.getByRole('button', { name: 'Reasignar participación', exact: true }).click()
  await confirm(page, 'Reasignar participación', 'Reasignar')
  await expect(page.getByText('Participación reasignada. La nueva persona recibirá una invitación.', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('cell', { name: replacement, exact: true })).toBeVisible()
  await expect(originalRow).toHaveCount(0)
})

import { expect, seededAssignment, test } from '../fixtures/huellapp.js'
import { confirm, qaMarker } from '../helpers/assignments.js'

test('ASI-04 - Registrar PRESENTE', async ({ page, context, loginAs }) => {
  const id = seededAssignment('TEST_QA_ATTENDANCE_ID')
  await context.grantPermissions(['geolocation'], { origin: 'http://localhost:5173' })
  await context.setGeolocation({ latitude: -33.45, longitude: -70.66, accuracy: 10 })
  await loginAs('MONITOR')
  await page.goto('/app/monitor/asignaciones/' + id)
  await expect(page.getByText(qaMarker, { exact: false }).first()).toBeVisible()
  await expect(page.getByText('Ya aceptaste esta instancia.', { exact: false })).toBeVisible()
  await expect(page.getByText('Estado: PENDIENTE', { exact: true })).toBeVisible()
  await page.getByLabel('Asistencia', { exact: true }).selectOption('PRESENTE')
  await page.getByRole('button', { name: 'Obtener ubicación', exact: true }).click()
  await expect(page.getByText('Ubicación obtenida.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Registrar asistencia', exact: true }).click()
  await confirm(page, 'Registrar asistencia', 'Confirmar asistencia')
  const present = page.getByText('Estado: PRESENTE', { exact: true })
  await expect(present).toBeVisible()
  await page.reload()
  await expect(present).toBeVisible()
})

import { assignmentData, expect, requireEnv, seededAssignment, test } from '../fixtures/huellapp.js'
import { createAssignment, openCreatedDetail, openEdit, qaDate, qaMarker, qaName, saveEdit, selectMonitor, shownDate } from '../helpers/assignments.js'

test('INS-01 - Crear instancia válida', async ({ page, loginAs }) => {
  const data = assignmentData('INS-01', 0)
  await loginAs('DIRECTIVA')
  const row = await createAssignment(page, data)
  await expect(row.getByRole('cell', { name: 'Capacitación', exact: true })).toBeVisible()
  await expect(row.getByRole('cell', { name: shownDate(data.date), exact: false })).toBeVisible()
})

test('INS-14 - Ver detalle de instancia', async ({ page, loginAs }) => {
  const data = assignmentData('INS-14', 1)
  await loginAs('DIRECTIVA')
  await openCreatedDetail(page, data)
  await expect(page.getByRole('heading', { name: 'Capacitación', exact: true })).toBeVisible()
  await expect(page.getByText(shownDate(data.date), { exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: data.monitor, exact: true })).toBeVisible()
})

test('INS-15 - Editar fecha', async ({ page, loginAs }) => {
  const data = assignmentData('INS-15', 2)
  const newDate = qaDate(data.date, 1)
  await loginAs('DIRECTIVA')
  await openCreatedDetail(page, data)
  await openEdit(page)
  await page.getByLabel('Fecha', { exact: true }).fill(newDate)
  await saveEdit(page)
  await page.reload()
  await expect(page.getByText(shownDate(newDate), { exact: true })).toBeVisible()
})

test('INS-21 - Editar participantes', async ({ page, loginAs }) => {
  const data = assignmentData('INS-21', 4)
  const replacement = requireEnv('TEST_QA_REPLACEMENT_NAME')
  await loginAs('DIRECTIVA')
  await openCreatedDetail(page, data)
  await openEdit(page)
  await page.getByRole('button', { name: '+ Agregar participante', exact: true }).click()
  await selectMonitor(page, 2, replacement)
  await saveEdit(page)
  await page.reload()
  await expect(page.getByRole('cell', { name: data.monitor, exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: replacement, exact: true })).toBeVisible()
})

test('INS-22 - Editar instancia NO_REALIZADA', async ({ page, loginAs }) => {
  const id = seededAssignment('TEST_QA_NO_REALIZADA_ID')
  const observation = qaName('INS-22')
  await loginAs('DIRECTIVA')
  await page.goto('/app/asignaciones/' + id)
  await expect(page.getByText(qaMarker, { exact: false }).first()).toBeVisible()
  await expect(page.getByText(/^(?:No realizada|NO_REALIZADA)$/i)).toBeVisible()
  await openEdit(page)
  await page.getByLabel('Observación (opcional)', { exact: true }).fill(observation)
  await saveEdit(page, 'La instancia continúa No realizada. La edición se guardó como corrección administrativa.')
  await page.reload()
  await expect(page.getByText(observation, { exact: true })).toBeVisible()
  await expect(page.getByText(/^(?:No realizada|NO_REALIZADA)$/i)).toBeVisible()
})

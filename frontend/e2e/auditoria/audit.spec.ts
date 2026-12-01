import { assignmentData, expect, test } from '../fixtures/huellapp.js'
import { openCreatedDetail, openEdit, qaName, saveEdit } from '../helpers/assignments.js'

test('AUD-04 - Creación y edición de instancia quedan registradas', async ({ page, loginAs }) => {
  const data = assignmentData('AUD-04', 9)
  const observation = qaName('AUD-04-edicion')
  await loginAs('DIRECTIVA')
  await openCreatedDetail(page, data)
  const id = new URL(page.url()).pathname.split('/').pop()!
  await openEdit(page)
  await page.getByLabel('Observación (opcional)', { exact: true }).fill(observation)
  await saveEdit(page)

  await page.getByRole('link', { name: 'Ver historial', exact: true }).click()
  await expect(page).toHaveURL('/app/auditoria?asignacion=' + id)
  await expect(page.getByRole('heading', { name: 'Auditoría', exact: true })).toBeVisible()
  const creation = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Crear instancia', exact: true }) })
  const edition = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Editar instancia', exact: true }) })
  await expect(creation).toBeVisible()
  await edition.getByRole('button', { name: 'Ver detalle', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Editar instancia' }).getByText(observation, { exact: true })).toBeVisible()
})

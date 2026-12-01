import { expect, requireWrites, test } from '../fixtures/huellapp.js'
import { qaName } from '../helpers/assignments.js'

test('COL-01 - Crear colegio', async ({ page, loginAs }) => {
  requireWrites()
  await loginAs('DIRECTIVA')
  const name = qaName('COL-01')
  await page.goto('/app/colegios')
  await page.getByRole('button', { name: '+ Crear colegio', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Crear colegio', exact: true })).toBeVisible()
  await page.getByLabel('Nombre del colegio *', { exact: true }).fill(name)

  for (const field of ['Región *', 'Comuna *']) {
    const select = page.getByLabel(field, { exact: true })
    const option = select.locator('option:not([value=""])').first()
    await expect(option).toBeAttached()
    await select.selectOption((await option.getAttribute('value'))!)
  }
  await page.getByLabel('Dirección *', { exact: true }).fill('Calle de prueba QA 100')
  await page.getByRole('button', { name: 'Crear colegio', exact: true }).click()
  await expect(page.getByText('Colegio creado correctamente.', { exact: false })).toBeVisible()

  await page.reload()
  await page.getByRole('searchbox', { name: 'Buscar por nombre o RBD' }).fill(name)
  await expect(page.getByRole('cell', { name, exact: true })).toBeVisible()
})

import { type Page } from '@playwright/test'
import { expect, test } from '../fixtures/huellapp.js'

async function expectModules(page: Page, paths: string[]) {
  const navigation = page.getByRole('navigation', { name: 'Navegación principal' })
  await expect(navigation.getByRole('link')).toHaveCount(paths.length)
  const links = await navigation.getByRole('link').evaluateAll((items) => items.map((item) => item.getAttribute('href')))
  expect(links.sort()).toEqual([...paths].sort())
}

const administration = ['/app/usuarios', '/app/colegios', '/app/catalogo-academico', '/app/auditoria']
const coordination = ['/app/inicio', '/app/asignaciones', '/app/asistencia', '/app/mis-asignaciones']

test('ROL-02 - Directiva ve sus módulos permitidos', async ({ page, loginAs }) => {
  await loginAs('DIRECTIVA')
  await expectModules(page, [...administration, ...coordination])
})

test('ROL-03 - Coordinador ve solo sus módulos permitidos', async ({ page, loginAs }) => {
  await loginAs('COORDINADOR')
  await expectModules(page, coordination)
})

test('ROL-04 - Monitor ve solo sus módulos permitidos', async ({ page, loginAs }) => {
  await loginAs('MONITOR')
  await expectModules(page, ['/app/monitor', '/app/monitor/asignaciones', '/app/monitor/asistencia'])
})

async function expectDenied(page: Page, paths: string[]) {
  for (const path of paths) {
    await test.step(path, async () => {
      await page.goto(path)
      await expect(page).toHaveURL('/app/acceso-denegado')
    })
  }
}

test('ROL-06 - Coordinador no accede por URL a módulos prohibidos', async ({ page, loginAs }) => {
  // El fixture comprueba que la sesión está activa y muestra el rol COORDINADOR.
  await loginAs('COORDINADOR')
  await page.goto('/app/catalogo-academico')
  await expect(page).toHaveURL('/app/acceso-denegado')
  await expect(page.getByRole('heading', { name: 'Acceso no disponible', exact: true })).toBeVisible()
  await expect(page.getByText('Tu rol no tiene acceso a esta sección.', { exact: true })).toBeVisible()
})

test('ROL-07 - Monitor no accede por URL a administración', async ({ page, loginAs }) => {
  await loginAs('MONITOR')
  await expectDenied(page, [...administration, '/app/asignaciones', '/app/asistencia'])
})

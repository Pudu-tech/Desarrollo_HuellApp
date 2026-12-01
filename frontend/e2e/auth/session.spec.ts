import { randomUUID } from 'node:crypto'
import { expect, requireEnv, test } from '../fixtures/huellapp.js'
import { logout, resetSession, submitLogin } from '../helpers/auth.js'

test('El inicio de sesión descarta el estado previo del navegador', async ({ page, context }) => {
  await resetSession(page)
  await context.addCookies([{ name: 'e2e-session', value: 'monitor', url: page.url() }])
  await page.evaluate(() => {
    localStorage.setItem('e2e-session', 'monitor')
    sessionStorage.setItem('e2e-session', 'monitor')
  })

  await resetSession(page)

  expect(await context.cookies()).toEqual([])
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0])
})

test('AUT-02 - Login con contraseña incorrecta', async ({ page }) => {
  const email = requireEnv('TEST_DIRECTIVA_EMAIL')
  await submitLogin(page, email, 'ClaveIncorrecta-' + randomUUID())
  await expect(page.getByText('Correo o contraseña incorrectos.', { exact: true })).toBeVisible()
  await expect(page).toHaveURL('/')
})

test('AUT-04 - Cerrar sesión', async ({ page, loginAs }) => {
  await loginAs('DIRECTIVA')
  await logout(page)
  await page.goto('/app/inicio')
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('heading', { name: 'Bienvenido a HuellApp' })).toBeVisible()
})

test('AUT-05 - Acceso a /app/* sin sesión', async ({ page }) => {
  for (const route of ['/app/inicio', '/app/colegios', '/app/monitor/asignaciones']) {
    await test.step(route, async () => {
      await page.goto(route)
      await expect(page).toHaveURL('/')
      await expect(page.getByRole('heading', { name: 'Bienvenido a HuellApp' })).toBeVisible()
    })
  }
})

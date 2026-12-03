import { expect, test } from '@playwright/test'

test('Una invitación que llega a la portada abre el formulario de contraseña', async ({ page }) => {
  const user = {
    id: 'b61c9879-682d-4dc9-a7c0-7d421e853716',
    email: 'invitado@example.org',
    aud: 'authenticated',
    user_metadata: {},
    app_metadata: {},
  }
  const password = 'Clave-de-prueba-123'

  await page.route('**/auth/v1/user', async (route) => {
    if (route.request().method() === 'PUT') {
      expect(route.request().postDataJSON()).toMatchObject({ password })
    }
    await route.fulfill({ json: user })
  })
  await page.route('**/auth/me', (route) => route.fulfill({
    json: { ...user, nombres: 'Usuario', apellido_paterno: 'Invitado', role_code: 'COORDINADOR' },
  }))
  await page.route('**/auth/v1/logout?scope=local', (route) => route.fulfill({ status: 204 }))

  await page.goto('/#access_token=test-access&refresh_token=test-refresh&expires_in=3600&token_type=bearer&type=invite')
  await expect(page).toHaveURL(/\/establecer-password#?$/)
  await page.getByLabel('Contraseña', { exact: true }).fill(password)
  await page.getByLabel('Confirmar contraseña').fill(password)
  const updated = page.waitForResponse((response) =>
    response.url().endsWith('/auth/v1/user') && response.request().method() === 'PUT',
  )
  await page.getByRole('button', { name: 'Establecer contraseña' }).click()
  expect((await updated).ok()).toBe(true)
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('heading', { name: 'Bienvenido a HuellApp' })).toBeVisible()
})

import { expect, type Page } from '@playwright/test'

export async function resetSession(page: Page) {
  // Usa un documento del mismo origen sin arrancar Supabase con una sesión anterior.
  const resetPath = '/__playwright_session_reset__'
  const resetRoute = (url: URL) => url.pathname === resetPath
  await page.route(resetRoute, (route) => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><title>Preparar sesión de prueba</title>',
  }), { times: 1 })
  try {
    await page.goto(resetPath)
    await page.context().clearCookies()
    await page.evaluate(() => {
      localStorage.clear()
      sessionStorage.clear()
    })
  } finally {
    await page.unroute(resetRoute)
  }
}

export async function submitLogin(page: Page, email: string, password: string) {
  await resetSession(page)
  await page.goto('/')
  await page.getByLabel('Correo electrónico', { exact: true }).fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Ingresando…', exact: true })).toBeHidden({
    timeout: 30_000,
  })
}

export async function logout(page: Page) {
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Bienvenido a HuellApp' })).toBeVisible()
}

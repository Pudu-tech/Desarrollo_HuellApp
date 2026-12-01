/**
 * HuellApp · Pruebas E2E de autenticación.
 *
 * Las credenciales de Directiva se reciben mediante variables de entorno.
 */
import { test, expect } from '@playwright/test'
import { submitLogin } from '../helpers/auth.js'

const email = process.env.TEST_DIRECTIVA_EMAIL
const password = process.env.TEST_DIRECTIVA_PASSWORD
const missingCredentials = 'Faltan TEST_DIRECTIVA_EMAIL o TEST_DIRECTIVA_PASSWORD.'

test('El formulario de acceso está disponible', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Bienvenido a HuellApp' })).toBeVisible()
  await expect(page.getByLabel('Correo electrónico', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Contraseña', { exact: true })).toBeVisible()
})

test.describe('Autenticación - Directiva', () => {
  test.skip(!process.env.CI && (!email || !password), missingCredentials)

  test('AUT-01 - Directiva puede iniciar sesión correctamente', async ({ page }) => {
    if (!email || !password) throw new Error(missingCredentials)

    await submitLogin(page, email, password)

    await expect(page).toHaveURL('/app/inicio')
    await expect(page.getByRole('complementary').getByText('DIRECTIVA', { exact: true })).toBeVisible()
  })
})

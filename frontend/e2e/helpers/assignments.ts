import { randomUUID } from 'node:crypto'
import { expect, type Page } from '@playwright/test'

export const qaMarker = 'QA-E2E'

export function qaName(caseId: string) {
  return [qaMarker, caseId, randomUUID().slice(0, 8)].join('-')
}

export function qaDate(base: string, offset: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(base)) throw new Error('TEST_QA_DATE debe tener formato AAAA-MM-DD.')
  const date = new Date(base + 'T12:00:00Z')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== base || date.getTime() <= Date.now()) {
    throw new Error('TEST_QA_DATE debe ser una fecha futura válida.')
  }
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}

export function shownDate(date: string) {
  return date.split('-').reverse().join('/')
}

export function confirm(page: Page, title: string, button: string) {
  return page.getByRole('dialog', { name: title }).getByRole('button', { name: button, exact: true }).click()
}

export async function selectMonitor(page: Page, index: number, name: string) {
  const select = page.getByLabel('Participante ' + index, { exact: true })
  const escaped = name.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')
  const option = select.getByRole('option', { name: new RegExp('^' + escaped + ' · MONITOR(?: · |$)') })
  await expect(option).toBeAttached()
  const value = await option.getAttribute('value')
  if (!value) throw new Error('El monitor QA no tiene una opción elegible.')
  await select.selectOption(value)
  await page.getByLabel('Tipo de participación', { exact: true }).nth(index - 1).selectOption({ label: 'Monitor' })
}

export async function createAssignment(page: Page, data: { name: string; date: string; monitor: string }) {
  await page.goto('/app/asignaciones')
  await page.getByRole('button', { name: '+ Crear instancia', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Nueva instancia' })).toBeVisible()
  await page.getByLabel('Tipo de actividad', { exact: true }).selectOption({ label: 'Capacitación' })
  await page.getByLabel('Fecha', { exact: true }).fill(data.date)
  await page.getByLabel('Hora de inicio', { exact: true }).fill('10:00')
  await page.getByLabel('Hora de término', { exact: true }).fill('11:00')
  await page.getByLabel('Lugar de la actividad', { exact: true }).fill(data.name)
  await selectMonitor(page, 1, data.monitor)
  await page.getByRole('button', { name: 'Crear instancia', exact: true }).click()
  await confirm(page, '¿Crear instancia?', 'Sí, crear instancia')
  await confirm(page, 'Instancia creada', 'Entendido')
  await page.getByRole('searchbox', { name: 'Buscar', exact: true }).fill(data.name)
  return page.getByRole('row').filter({ has: page.getByRole('cell', { name: data.name, exact: true }) })
}

export async function openCreatedDetail(page: Page, data: { name: string; date: string; monitor: string }) {
  const row = await createAssignment(page, data)
  await row.getByRole('link', { name: 'Ver detalle', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Detalle de instancia', exact: true })).toBeVisible()
  await expect(page.getByText(data.name, { exact: true })).toBeVisible()
}

export async function openEdit(page: Page) {
  await page.getByRole('button', { name: 'Editar instancia', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Editar instancia', exact: true })).toBeVisible()
}

export async function saveEdit(page: Page, acknowledgement?: string) {
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  await confirm(page, '¿Guardar cambios?', 'Sí, guardar cambios')
  if (acknowledgement) {
    await expect(page.getByRole('dialog', { name: 'Cambios guardados' }).getByText(acknowledgement)).toBeVisible()
  }
  await confirm(page, 'Cambios guardados', 'Entendido')
}

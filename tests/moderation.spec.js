import { globSync, readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'

// Wrangler writes simulated messages here. Never use a real mailbox in tests.
function inbox() {
  return globSync('.wrangler/tmp/email/*/email-text/*.txt')
}

test('moderator signs in, reviews anonymous tics and signs out', async ({ page, request }) => {
  await page.setViewportSize({ width: 375, height: 720 })
  const stamp = Math.random().toString(36).slice(2).replaceAll(/\d/g, 'x')
  const approve = 'Ik tel de vogels. ' + stamp
  const reject = 'Ik zing voor de vogels. ' + stamp
  for (const title of [approve, reject]) {
    const response = await request.post('/api/tics', { data: { title } })
    expect(response.status()).toBe(202)
  }
  await page.goto('/beheer')
  await expect(page.getByText(approve)).toHaveCount(0)
  const previous = new Set(inbox())
  await page.getByLabel('E-mailadres van de beheerder').fill('test@example.org')
  await page.getByText('Stuur mij een code').click()
  const getCode = () => inbox().filter(file => !previous.has(file))
    .map(file => readFileSync(file, 'utf8').match(/inlogcode is (\d{8})/)?.[1]).find(Boolean)
  await expect.poll(getCode).toBeTruthy()
  await page.getByLabel('Inlogcode van 8 cijfers').fill(getCode())
  await page.getByRole('button', { name: 'Inloggen' }).click()
  const row = title => page.getByRole('article').filter({ hasText: title })
  await row(approve).getByText('Goedkeuren').click()
  await row(approve).getByText('Ja, publiceren').click()
  await expect(row(approve)).toHaveCount(0)
  await row(reject).getByText('Afwijzen').click()
  await row(reject).getByText('Ja, verwijderen').click()
  await expect(row(reject)).toHaveCount(0)
  const feed = await (await request.get('/api/tics')).json()
  expect(feed.map(tic => tic.title)).toContain(approve)
  expect(feed.map(tic => tic.title)).not.toContain(reject)
  await page.getByText('Uitloggen', { exact: true }).click()
  await expect(page.getByText('Je bent uitgelogd.')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('E-mailadres van de beheerder')).toBeVisible()
})

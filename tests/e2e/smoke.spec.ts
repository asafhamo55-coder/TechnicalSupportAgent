import { expect, test } from '@playwright/test'

test('Hebrew is RTL with the Hebrew new-ticket heading; EN switches to LTR', async ({ page }) => {
  await page.goto('/he/cases/new')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { name: 'פנייה חדשה' })).toBeVisible()
  await page.getByRole('link', { name: 'EN' }).click()
  await expect(page).toHaveURL(/\/en\/cases\/new$/)
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
})

test('home: one big New ticket action that opens the ticket form', async ({ page }) => {
  await page.goto('/en')
  await expect(page.getByRole('heading', { level: 1, name: "What's next?" })).toBeVisible()
  await page.locator('main').getByRole('link', { name: 'New ticket' }).click()
  await expect(page).toHaveURL(/\/en\/cases\/new$/)
  await expect(page.getByLabel('Describe the problem')).toBeVisible()
})

test('home: the "How this works" guide can be dismissed and stays dismissed', async ({ page }) => {
  await page.goto('/he')
  await expect(page.getByRole('heading', { name: 'איך זה עובד' })).toBeVisible()
  await page.getByRole('button', { name: 'הבנתי' }).last().click()
  await expect(page.getByRole('heading', { name: 'איך זה עובד' })).toBeHidden()
  await page.reload()
  await expect(page.getByRole('button', { name: 'איך זה עובד' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'איך זה עובד' })).toBeHidden()
})

test('knowledge page renders in both languages', async ({ page }) => {
  await page.goto('/en/knowledge')
  await expect(page.getByRole('heading', { level: 1, name: 'What the assistant knows' })).toBeVisible()
  await page.goto('/he/knowledge')
  await expect(page.getByRole('heading', { level: 1, name: 'מה העוזר יודע' })).toBeVisible()
})

test('typing a ticket shows live guidance with copyable questions', async ({ page }) => {
  await page.goto('/en/cases/new')
  await page.getByLabel('Describe the problem').fill('Invoices stopped sending by mail, error 535 5.7.3')
  await expect(page.getByText('Looks like: Email')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy all as a message' })).toBeVisible()
})

for (const path of ['/en', '/he', '/he/cases/new', '/en/cases', '/he/cases', '/en/knowledge', '/he/knowledge', '/en/login', '/he/account']) {
  test(`no horizontal scroll at 375px on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto(path)
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual(375)
  })
}

test('cases list renders in both languages', async ({ page }) => {
  await page.goto('/en/cases')
  await expect(page.getByRole('heading', { name: 'Cases', exact: true })).toBeVisible()
  await page.goto('/he/cases')
  await expect(page.getByRole('heading', { name: 'פניות', exact: true })).toBeVisible()
})

test('login offers email + password, with the email link as a fallback', async ({ page }) => {
  await page.goto('/he/login')
  await expect(page.getByLabel('סיסמה')).toBeVisible()
  await expect(page.getByRole('button', { name: 'כניסה' })).toBeVisible()
  await expect(page.getByText('או קבל קישור כניסה במייל')).toBeVisible()
})

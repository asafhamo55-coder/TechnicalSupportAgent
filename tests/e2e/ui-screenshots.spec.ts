import { test } from '@playwright/test'

// Visual review aid, off by default: UI_SHOTS=1 pnpm e2e ui-screenshots
// Writes test-results/ui-*.png (desktop 1280 and phone 375) for a human look.
test.skip(!process.env.UI_SHOTS, 'set UI_SHOTS=1 to capture UI screenshots')

const TICKET = {
  en: 'All users: invoices are not sent by mail since the upgrade, error "535 5.7.3 Authentication unsuccessful". Priority 25.1 cloud, web interface.',
  he: 'כל המשתמשים: חשבוניות לא נשלחות במייל מאז השדרוג, שגיאה "535 5.7.3 Authentication unsuccessful". Priority 25.1 בענן, ממשק Web.',
} as const

const SIZES = { desktop: { width: 1280, height: 900 }, mobile: { width: 375, height: 812 } } as const

for (const locale of ['he', 'en'] as const) {
  for (const [size, viewport] of Object.entries(SIZES)) {
    test(`new ticket ${locale} ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto(`/${locale}/cases/new`)
      await page.screenshot({ path: `test-results/ui-new-ticket-empty-${locale}-${size}.png`, fullPage: size === 'mobile' })
      await page.locator('#ticket-body').fill(TICKET[locale])
      await page.waitForTimeout(1200)
      await page.screenshot({ path: `test-results/ui-new-ticket-${locale}-${size}.png`, fullPage: size === 'mobile' })
    })

    test(`home and knowledge ${locale} ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto(`/${locale}`)
      await page.screenshot({ path: `test-results/ui-home-${locale}-${size}.png`, fullPage: true })
      await page.goto(`/${locale}/knowledge`)
      await page.screenshot({ path: `test-results/ui-knowledge-${locale}-${size}.png`, fullPage: true })
    })

    test(`cases ${locale} ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto(`/${locale}/cases`)
      await page.screenshot({ path: `test-results/ui-cases-${locale}-${size}.png`, fullPage: true })
      const first = page.locator('main ul a[href*="/cases/"]').first()
      if (await first.count()) {
        await first.click()
        await page.waitForLoadState('networkidle')
        await page.screenshot({ path: `test-results/ui-case-${locale}-${size}.png`, fullPage: true })
      }
    })
  }

  test(`login and account ${locale}`, async ({ page }) => {
    await page.setViewportSize(SIZES.desktop)
    await page.goto(`/${locale}/login`)
    await page.screenshot({ path: `test-results/ui-login-${locale}.png` })
    await page.goto(`/${locale}/account`)
    await page.screenshot({ path: `test-results/ui-account-${locale}.png` })
  })
}

test('dark mode new ticket', async ({ page }) => {
  await page.setViewportSize(SIZES.desktop)
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/he/cases/new')
  await page.locator('#ticket-body').fill(TICKET.he)
  await page.waitForTimeout(1200)
  await page.screenshot({ path: 'test-results/ui-new-ticket-he-dark.png' })
})

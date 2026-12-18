import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/**
 * Accessibility audit (axe-core, WCAG 2.1 A/AA + best practices) of every page, in both languages
 * and both themes, plus the command palette and shortcuts help. Runs with the e2e auth bypass
 * (playwright.config.ts): `pnpm e2e a11y`.
 *
 * KNOWN lists issues in components owned by other work streams (assist panel, explain view,
 * customer-message composer, attachments). They are excluded by rule + selector only, so anything
 * else on the same page still fails the test.
 */

const PAGES = ['', '/cases', '/cases/new', '/knowledge', '/account', '/login', '/no-such-page'] as const
const LOCALES = ['he', 'en'] as const
const THEMES = ['light', 'dark'] as const

/** Known violations in files this audit may not edit: rule + a test on the failing node's HTML. */
const KNOWN: Array<{ rule: string; node: RegExp; why: string }> = []

test.describe.configure({ timeout: 90_000 })

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations
    .map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes
        .filter((n) => !KNOWN.some((k) => k.rule === v.id && k.node.test(n.html)))
        .map((n) => `${n.target.join(' ')} :: ${n.html.slice(0, 160)} :: ${n.failureSummary?.split('\n').slice(1, 2).join(' ')}`),
    }))
    .filter((v) => v.nodes.length > 0)
}

async function gotoThemed(page: Page, path: string, theme: (typeof THEMES)[number]) {
  await page.addInitScript((t) => window.localStorage.setItem('theme', t), theme)
  await page.goto(path)
  await page.waitForLoadState('networkidle')
}

for (const theme of THEMES) {
  for (const locale of LOCALES) {
    for (const path of PAGES) {
      test(`axe: /${locale}${path} (${theme})`, async ({ page }) => {
        await gotoThemed(page, `/${locale}${path}`, theme)
        const violations = await audit(page)
        expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
      })
    }
  }
}

for (const locale of LOCALES) {
  test(`axe: phone layout /${locale} and /${locale}/cases`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    for (const path of ['', '/cases']) {
      await gotoThemed(page, `/${locale}${path}`, 'light')
      const violations = await audit(page)
      expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
    }
  })

  test(`axe: new ticket with live guidance (${locale})`, async ({ page }) => {
    await gotoThemed(page, `/${locale}/cases/new`, 'light')
    await page.locator('#ticket-body').fill('Invoices stopped sending by mail since the upgrade, error 535 5.7.3 Authentication unsuccessful')
    await page.waitForTimeout(1200)
    const violations = await audit(page)
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
  })
}

for (const theme of THEMES) {
  test(`palette and shortcuts help: axe-clean, keyboard-only, focus returns (${theme})`, async ({ page }) => {
    // Reduced motion: dialogs appear without the fade/scale, so axe samples final colours (and
    // the reduced-motion path is exercised).
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await gotoThemed(page, '/he', theme)
    const trigger = page.getByRole('button', { name: 'חיפוש ופקודות' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const palette = page.getByRole('dialog', { name: 'חיפוש ופקודות' })
    await expect(palette).toBeVisible()
    await expect(page.getByRole('combobox')).toBeFocused()
    expect(await audit(page), 'palette').toEqual([])

    // Filtering, then Escape returns focus to the button that opened it.
    await page.keyboard.type('ידע')
    await expect(page.getByRole('option', { name: /^ידע/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(palette).toBeHidden()
    await expect(trigger).toBeFocused()

    // "?" opens the help; Escape closes it and focus goes back.
    await page.keyboard.press('?')
    const help = page.getByRole('dialog', { name: 'קיצורי מקלדת' })
    await expect(help).toBeVisible()
    expect(await audit(page), 'help').toEqual([])
    await page.keyboard.press('Escape')
    await expect(help).toBeHidden()
    await expect(trigger).toBeFocused()
  })
}

test('shortcuts: N, G then C, "/" focuses the page search; keys typed in a field are ignored', async ({ page }) => {
  await page.goto('/en')
  await page.waitForLoadState('networkidle')
  await page.locator('body').press('n')
  // Generous timeouts: the dev server compiles each route on first visit.
  await expect(page).toHaveURL(/\/en\/cases\/new$/, { timeout: 30_000 })
  await page.waitForLoadState('networkidle')
  // Typing in the ticket box must not trigger shortcuts.
  await page.locator('#ticket-body').fill('')
  await page.locator('#ticket-body').press('g')
  await page.locator('#ticket-body').press('c')
  await expect(page).toHaveURL(/\/en\/cases\/new$/)
  await page.locator('#ticket-body').blur()
  await page.keyboard.press('g')
  await page.keyboard.press('c')
  await expect(page).toHaveURL(/\/en\/cases$/, { timeout: 30_000 })
  await page.waitForLoadState('networkidle')
  await page.keyboard.press('/')
  await expect(page.locator('main input[type="search"]')).toBeFocused()
})

test('palette: run a command with the keyboard only (switch theme), and Ctrl+K toggles', async ({ page }) => {
  await gotoThemed(page, '/en/knowledge', 'light')
  await page.keyboard.press('ControlOrMeta+k')
  await page.keyboard.type('dark')
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.keyboard.press('ControlOrMeta+k')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('ControlOrMeta+k')
  await expect(page.getByRole('dialog')).toBeHidden()
})

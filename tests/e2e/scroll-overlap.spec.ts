import { expect, test, type Page } from '@playwright/test'

/**
 * "The screens move on each other when I scroll": sticky and fixed layers must never cover the
 * content that scrolls past them. On the new-ticket page the guidance column is sticky beside the
 * ticket box; the customer-message composer and the footer sit below both columns and must never
 * slide under (or over) that column, and on phones nothing may end up behind the bottom tab bar.
 */

const SIZES = [
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 375, height: 812 },
]

// Long enough for the live panel and the composer to render; reproduce steps with expected and actual.
const TICKET = [
  'נושא: בממשק ה-Web אי אפשר להקליט מחדש מקרו שעבד בממשק החלונאי (ההקלטה לא נעצרת והמקרו לא נשמר)',
  'גרסה: 26.1',
  'התקלה שוחזרה בהתקנה סטנדרטית של גרסה 26.1',
  '',
  'תיאור התקלה',
  'ללקוח יש מקרו שעבד תקין בממשק החלונאי. אחרי המעבר לממשק ה-Web אי אפשר להקליט אותו מחדש. בסוף ההקלטה אי אפשר לעצור אותה, ולכן המקרו לא נשמר.',
  '',
  'שלבי המקרו',
  '',
  'מתחילים במסך פק"עות.',
  'נכנסים לתוך מק"ט במסך מוצרים.',
  'מעתיקים נספחים באמצעות אחסון תאים.',
  'חוזרים למסך פק"עות.',
  'מדביקים את הנספחים במסך הבן "נספחים".',
  '',
  'תוצאה צפויה: אפשר לעצור את ההקלטה, המקרו נשמר ועובד בממשק ה-Web כמו בממשק החלונאי.',
  'תוצאה בפועל: אי אפשר לעצור את ההקלטה, והמקרו לא נשמר.',
  '',
  'סטטוס: ב-17/12/26 נשלחה לפונה הודעה שהנושא נבדק ושהתיעוד שהעבירה יעזור בבדיקה.',
].join('\n')

type Box = { top: number; bottom: number; left: number; right: number }

/** Every visible sticky/fixed layer (except the app header itself) and the boxes it must not cover. */
async function measure(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element | null) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null
    }
    const header = document.querySelector('[data-app-header]')
    const tabBar = document.querySelector('[data-tab-bar]')
    const z = (el: Element) => Number.parseInt(getComputedStyle(el).zIndex, 10) || 0
    const layers = [...document.querySelectorAll('main *')]
      .filter((el) => ['sticky', 'fixed'].includes(getComputedStyle(el).position))
      .map((el) => {
        const b = box(el)
        const top = Number.parseFloat(getComputedStyle(el).top)
        return {
          name: `${el.tagName.toLowerCase()} ${(el.getAttribute('aria-label') ?? el.className.toString()).slice(0, 60)}`,
          box: b,
          z: z(el),
          // Stuck: held at its `top` offset rather than released with the end of its container.
          stuck: b !== null && Number.isFinite(top) && Math.abs(b.top - top) <= 1,
        }
      })
    const tabBarVisible = tabBar ? getComputedStyle(tabBar).display !== 'none' : false
    return {
      header: box(header),
      headerZ: header ? z(header) : 0,
      headerBg: header ? getComputedStyle(header).backgroundColor : '',
      tabBar: tabBarVisible ? box(tabBar) : null,
      tabBarBg: tabBar ? getComputedStyle(tabBar).backgroundColor : '',
      composer: box(document.querySelector('[data-testid="customer-composer"]')),
      footer: box(document.querySelector('body > footer')),
      layers,
      innerHeight: window.innerHeight,
    }
  })
}

/** Scrolls to the bottom until the page stops growing (late content, fonts). */
async function scrollToEnd(page: Page) {
  await expect
    .poll(async () =>
      page.evaluate(async () => {
        window.scrollTo(0, document.documentElement.scrollHeight)
        await new Promise((r) => setTimeout(r, 150))
        return Math.abs(window.scrollY + window.innerHeight - document.documentElement.scrollHeight) <= 1
      }),
    )
    .toBe(true)
}

const overlaps = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1

/** An rgb()/rgba() colour with no transparency. */
const isOpaque = (c: string) => /^rgb\(/.test(c) || /^rgba\(.*,\s*1\)$/.test(c)

for (const size of SIZES) {
  test(`new ticket at ${size.width}x${size.height}: no sticky layer covers the composer, footer or tab bar`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize(size)
    await page.goto('/he/cases/new')
    await page.getByLabel('תאר את הבעיה').fill(TICKET)
    await expect(page.getByTestId('customer-composer')).toBeVisible()

    const first = await measure(page)
    expect(isOpaque(first.headerBg), `app header background ${first.headerBg}`).toBe(true)
    if (first.tabBar) expect(isOpaque(first.tabBarBg), `tab bar background ${first.tabBarBg}`).toBe(true)

    const total = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y <= total; y += 300) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y)
      await page.waitForTimeout(50)
      const m = await measure(page)
      for (const layer of m.layers) {
        if (!layer.box || layer.box.bottom <= 0 || layer.box.top >= m.innerHeight) continue
        // Wherever a sticky column goes, the opaque app header stays above it.
        expect(layer.z, `${layer.name} stacks above the app header`).toBeLessThan(m.headerZ)
        // While it is stuck (not yet released at the end of its row), it sits below the header.
        if (m.header && layer.stuck) expect(layer.box.top, `${layer.name} under the header at y=${y}`).toBeGreaterThanOrEqual(m.header.bottom - 1)
        for (const [name, other] of [
          ['composer', m.composer],
          ['footer', m.footer],
          ['tab bar', m.tabBar],
        ] as const) {
          if (other) expect(overlaps(layer.box, other), `${layer.name} overlaps the ${name} at y=${y}`).toBe(false)
        }
      }
    }

    // Scrolled to the very end, the composer and the footer text sit fully above the phone tab bar.
    await scrollToEnd(page)
    const end = await measure(page)
    if (end.tabBar) {
      if (end.composer) expect(end.composer.bottom).toBeLessThanOrEqual(end.tabBar.top)
      if (end.footer) {
        const text = await page.locator('body > footer bdi').boundingBox()
        expect(text && text.y + text.height).toBeLessThanOrEqual(end.tabBar.top)
      }
    }
  })
}

for (const path of ['/en', '/he/knowledge', '/he/account', '/he/no-such-page']) {
  test(`${path} at 375px: the last content clears the tab bar`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto(path)
    await expect(page.locator('body > footer bdi')).toBeVisible()
    await scrollToEnd(page)
    const m = await measure(page)
    if (!m.tabBar) return
    const text = await page.locator('body > footer bdi').boundingBox()
    expect(text && text.y + text.height).toBeLessThanOrEqual(m.tabBar.top)
  })
}

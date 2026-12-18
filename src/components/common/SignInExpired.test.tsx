import { expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Intl } from '@/test/intl'
import en from '../../../messages/en.json'
import he from '../../../messages/he.json'

vi.mock('next/navigation', () => ({ usePathname: () => '/he/cases/new' }))
const { SignInExpired } = await import('./SignInExpired')
const { BidiText } = await import('./BidiText')

test('says the sign-in expired and links to sign-in, coming back to this page', () => {
  render(
    <Intl locale="he">
      <SignInExpired />
    </Intl>,
  )
  expect(screen.getByRole('alert')).toHaveTextContent(he.errors.signInExpired)
  expect(screen.getByRole('link', { name: he.errors.signInAgain })).toHaveAttribute('href', '/he/login?next=%2Fhe%2Fcases%2Fnew')
})

test('the errors namespace has the same keys in Hebrew and English', () => {
  expect(Object.keys(he.errors).sort()).toEqual(Object.keys(en.errors).sort())
  expect(en.errors.signInExpired).toBe('Your sign-in expired — sign in again')
})

test('BidiText isolates Latin runs and quoted button names inside Hebrew', () => {
  const { container } = render(<BidiText text={'לוחצים "נתח ב-Claude" כשהשרת מחזיר 535 5.7.3 / 5.7.139.'} />)
  const bdis = [...container.querySelectorAll('bdi')].map((b) => [b.getAttribute('dir'), b.textContent])
  expect(bdis).toEqual([
    ['rtl', '"נתח ב-Claude"'],
    ['ltr', 'Claude'],
    ['ltr', '535 5.7.3 / 5.7.139'],
  ])
  expect(container.textContent).toBe('לוחצים "נתח ב-Claude" כשהשרת מחזיר 535 5.7.3 / 5.7.139.')
})

test('Hebrew messages use plain straight quotes, not „…”', () => {
  expect(JSON.stringify(he)).not.toMatch(/[„”]/)
})

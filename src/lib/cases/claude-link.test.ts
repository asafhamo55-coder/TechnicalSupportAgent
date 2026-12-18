import { expect, test } from 'vitest'
import { claudeUrl, openInClaudePrompt } from './claude-link'

test('prompt names the case and speaks the UI language', () => {
  const en = openInClaudePrompt('c-123', 'en')
  const he = openInClaudePrompt('c-123', 'he')
  expect(en).toContain('c-123')
  expect(en).toContain('Diagnose')
  expect(he).toContain('c-123')
  expect(he).toContain('אבחן')
})

test('prompt asks Claude to look at the screenshots when the case has any', () => {
  expect(openInClaudePrompt('c-1', 'en')).not.toContain('get_case_attachments')
  expect(openInClaudePrompt('c-1', 'en', 3)).toContain('3 attached screenshots')
  expect(openInClaudePrompt('c-1', 'en', 1)).toContain('1 attached screenshot:')
  expect(openInClaudePrompt('c-1', 'he', 2)).toContain('get_case_attachments')
  expect(new URL(claudeUrl('c-1', 'en', 2)).searchParams.get('q')).toContain('get_case_attachments')
})

test('claudeUrl opens a new claude.ai chat with the prompt prefilled', () => {
  const url = new URL(claudeUrl('c-1', 'he'))
  expect(url.origin + url.pathname).toBe('https://claude.ai/new')
  expect(url.searchParams.get('q')).toBe(openInClaudePrompt('c-1', 'he'))
})

test('the opening prompt asks for the explained, non-technical format in both languages', () => {
  const en = openInClaudePrompt('c-9', 'en')
  expect(en).toMatch(/not technical/)
  expect(en).toMatch(/plain words/)
  expect(en).toMatch(/numbered fix steps in Priority/)
  expect(en).toMatch(/what I should see after each step/)
  expect(en).toMatch(/ticket's language/)
  expect(en).toMatch(/knowledge base first/)
  expect(en).toMatch(/search the web for public Priority documentation and cite the links/)
  expect(en).toContain('save_diagnosis')

  const he = openInClaudePrompt('c-9', 'he')
  expect(he).toContain('במילים פשוטות')
  expect(he).toContain('צעדי תיקון ממוספרים')
  expect(he).toContain('בשפת הפנייה')
  expect(he).toContain('מאגר הידע')
  expect(he).toContain('save_diagnosis')
})

test('the prefilled URL stays well within browser limits', () => {
  for (const l of ['he', 'en'] as const) expect(claudeUrl('00000000-0000-0000-0000-000000000000', l).length).toBeLessThan(4000)
})

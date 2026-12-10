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

test('claudeUrl opens a new claude.ai chat with the prompt prefilled', () => {
  const url = new URL(claudeUrl('c-1', 'he'))
  expect(url.origin + url.pathname).toBe('https://claude.ai/new')
  expect(url.searchParams.get('q')).toBe(openInClaudePrompt('c-1', 'he'))
})

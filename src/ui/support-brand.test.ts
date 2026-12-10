import { describe, expect, it } from 'vitest'
import { tokens, SUPPORT_ACCENT, palette } from './tokens'

describe('Priority Support Agent brand', () => {
  it('uses brand blue as primary and teal as the sub-brand accent', () => {
    expect(tokens.support.primary).toBe('#2563EB')
    expect(SUPPORT_ACCENT).toBe('#0D9488')
  })
  it('has a dark palette for the support hub', () => {
    expect(palette('support', 'dark').primary).toBe('#60A5FA')
  })
})

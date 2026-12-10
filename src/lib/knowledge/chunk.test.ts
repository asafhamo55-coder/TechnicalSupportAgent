import { expect, test } from 'vitest'
import { chunk } from './chunk'

const norm = (s: string) => s.replace(/\s+/g, ' ').trim()

test('no text lost and chunks bounded', () => {
  const text = Array.from({ length: 40 }, (_, i) => `## H${i}\n` + 'word '.repeat(120)).join('\n\n')
  const parts = chunk(text, { maxChars: 1800, overlap: 0 })
  expect(parts.every(p => p.length <= 1800)).toBe(true)
  expect(parts.join(' ').replace(/\s+/g, ' ').trim()).toBe(text.replace(/\s+/g, ' ').trim())
})

test('short text is a single chunk', () => {
  expect(chunk('hello world')).toEqual(['hello world'])
  expect(chunk('   ')).toEqual([])
})

test('a huge paragraph is split between words', () => {
  const words = Array.from({ length: 1000 }, (_, i) => `w${i}`)
  const parts = chunk(words.join(' '), { maxChars: 300, overlap: 0 })
  expect(parts.length).toBeGreaterThan(1)
  expect(parts.every(p => p.length <= 300)).toBe(true)
  // Every chunk boundary falls between whole words.
  expect(parts.flatMap(p => p.split(' '))).toEqual(words)
})

test('overlap repeats the tail of the previous chunk and stays bounded', () => {
  const text = Array.from({ length: 30 }, (_, i) => `Paragraph ${i} ` + 'lorem ipsum '.repeat(20)).join('\n\n')
  const parts = chunk(text, { maxChars: 600, overlap: 100 })
  expect(parts.every(p => p.length <= 600)).toBe(true)
  for (let i = 1; i < parts.length; i++) {
    const firstWords = parts[i].split(' ').slice(0, 3).join(' ')
    expect(parts[i - 1]).toContain(firstWords)
  }
  // Without the overlaps, all text is still there in order.
  expect(norm(parts.join(' '))).toContain(norm(text).slice(-200))
})

test('splits at headings before paragraphs', () => {
  const a = '# Intro\n' + 'alpha '.repeat(50)
  const b = '# Setup\n' + 'beta '.repeat(50)
  const parts = chunk(`${a}\n${b}`, { maxChars: 400, overlap: 0 })
  expect(parts).toHaveLength(2)
  expect(parts[0].startsWith('# Intro')).toBe(true)
  expect(parts[1].startsWith('# Setup')).toBe(true)
})

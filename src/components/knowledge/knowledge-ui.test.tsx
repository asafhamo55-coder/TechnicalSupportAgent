import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Intl } from '@/test/intl'
import { parseArticle, placeImages } from '@/lib/knowledge/article'
import type { KnowledgeImageView } from '@/lib/knowledge/image-view'
import type { SourceRef } from '@/components/case/types'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

const { ArticleBody } = await import('./ArticleBody')
const { StepScreenshots } = await import('./StepScreenshots')

const view = (ord: number, caption: string | null, o: Partial<KnowledgeImageView> = {}): KnowledgeImageView => ({
  itemId: 'k1',
  ord,
  url: `https://s.test/${ord}.png`,
  caption,
  width: 800,
  height: 500,
  ...o,
})

test('article: screenshots sit at their markers, boxes reserved, lazy, tap to zoom', () => {
  const body = 'פתחו את המסך.\n1. היכנסו ל-Mail Options.\n[צילום מסך 1]\n2. שמרו.'
  const { blocks } = placeImages(parseArticle(body), [view(0, 'איור 1: הגדרות דואר')])
  const { container } = render(
    <Intl locale="he">
      <ArticleBody blocks={blocks} />
    </Intl>,
  )
  const img = container.querySelector('img')!
  expect(img).toHaveAttribute('width', '800')
  expect(img).toHaveAttribute('height', '500')
  expect(img).toHaveAttribute('loading', 'lazy')
  // The picture comes after step 1 and before step 2, in reading order.
  const html = container.innerHTML
  expect(html.indexOf('Mail Options')).toBeLessThan(html.indexOf('s.test/0.png'))
  expect(html.indexOf('s.test/0.png')).toBeLessThan(html.indexOf('שמרו'))
  expect(container.querySelector('figcaption')?.textContent).toBe('איור 1: הגדרות דואר')
  // Latin runs inside Hebrew are isolated.
  expect(container.querySelector('bdi[dir="ltr"]')?.textContent).toBe('Mail Options')

  fireEvent.click(screen.getByRole('button', { name: 'הגדלה: איור 1: הגדרות דואר' }))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

test('article: each numbered step has its own copy button', () => {
  render(
    <Intl locale="en">
      <ArticleBody blocks={parseArticle('1. Open **Mail Options**.\n2. Press `Send`.\n- a note')} />
    </Intl>,
  )
  expect(screen.getByRole('button', { name: 'Copy step 1' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Copy step 2' })).toBeInTheDocument()
  expect(screen.getAllByRole('button')).toHaveLength(2)
})

test('article: an expired link refreshes the page once', () => {
  const { blocks } = placeImages(parseArticle('[Screenshot 1]'), [view(0, null)])
  const { container } = render(
    <Intl locale="en">
      <ArticleBody blocks={blocks} />
    </Intl>,
  )
  const img = container.querySelector('img')!
  fireEvent.error(img)
  fireEvent.error(img)
  expect(refresh).toHaveBeenCalledTimes(1)
})

test('article: links in a body are only http(s), raw HTML stays text', () => {
  const { container } = render(
    <Intl locale="en">
      <ArticleBody blocks={parseArticle('<script>alert(1)</script> [docs](https://p.test) [x](javascript:alert(1))')} />
    </Intl>,
  )
  expect(container.querySelector('script')).toBeNull()
  expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['https://p.test'])
})

const source = (o: Partial<SourceRef> = {}): SourceRef => ({
  itemId: 'k1',
  title: 'Mail SOP: Mail Options',
  sourceUrl: null,
  trustTier: 'official',
  docType: 'sop',
  updatedAt: null,
  priorityVersions: [],
  snippet: '',
  caseId: null,
  ...o,
})

test('step screenshots: the cited item picture that fits the step, linking to the article', () => {
  render(
    <Intl locale="en">
      <StepScreenshots
        step={{ action: 'Set Mail Method to Office 365', where: 'Mail Options', sourceIds: ['k1'] }}
        sources={[source({ images: [view(0, 'Figure 1: Users'), view(1, 'Figure 2: Mail Options form')] })]}
      />
    </Intl>,
  )
  expect(screen.getByText('How the screen should look')).toBeInTheDocument()
  expect(screen.getByRole('img')).toHaveAttribute('src', 'https://s.test/1.png')
  expect(screen.getByRole('link', { name: 'From: Mail SOP: Mail Options' })).toHaveAttribute('href', '/en/knowledge/k1')
})

test('step screenshots: nothing when the cited items have no pictures', () => {
  const { container } = render(
    <Intl locale="en">
      <StepScreenshots step={{ action: 'x', sourceIds: ['k1', 'k2'] }} sources={[source(), source({ itemId: 'k3', images: [view(0, null)] })]} />
    </Intl>,
  )
  expect(container).toBeEmptyDOMElement()
})

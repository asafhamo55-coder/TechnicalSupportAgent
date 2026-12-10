import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { DiagnosisCause, DiagnosisStep } from '@/lib/ai/schemas'
import { Intl } from '@/test/intl'
import { CauseCard } from './CauseCard'
import type { SourceRef } from './types'

const step = (o: Partial<DiagnosisStep> = {}): DiagnosisStep => ({
  text: 'Open Mail Servers (הגדרות שרת דואר)',
  sourceIds: ['k1'],
  agentReasoning: false,
  ...o,
})

const causeWith = (o: Partial<DiagnosisStep> = {}): DiagnosisCause => ({
  title: 'Basic SMTP auth disabled by Microsoft',
  likelihood: 'likely',
  why: 'Microsoft retired basic auth.',
  confirm: [step({ text: 'Check the mail log for 535 5.7.3', ...o })],
  fix: [step({ text: 'Switch the mail method to O365', ...o }), step({ text: 'Re-send the invoice', ...o })],
})

const src: SourceRef = {
  itemId: 'k1',
  title: 'Mail via Office 365',
  sourceUrl: 'https://example.com/kb/1',
  trustTier: 'official',
  docType: 'dev_doc',
  updatedAt: '2026-11-20',
  priorityVersions: ['25.1'],
  snippet: '',
  caseId: null,
}

test('agent-reasoning step shows no-source badge', () => {
  render(<Intl locale="en"><CauseCard cause={causeWith({ agentReasoning: true, sourceIds: [] })} index={0} sources={[]} onFeedback={() => {}} /></Intl>)
  expect(screen.getAllByText('Agent reasoning – no source').length).toBeGreaterThan(0)
})

test('shows title, likelihood and the cited source chips', () => {
  render(<Intl locale="en"><CauseCard cause={causeWith()} index={0} sources={[src]} onFeedback={() => {}} /></Intl>)
  expect(screen.getByText('Basic SMTP auth disabled by Microsoft')).toBeInTheDocument()
  expect(screen.getByText('Likely')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: /Likely/ })).toBeInTheDocument()
  expect(screen.getAllByText('Mail via Office 365')).toHaveLength(3)
  expect(screen.queryByText('Agent reasoning – no source')).toBeNull()
  expect(screen.getByText('How to confirm')).toBeInTheDocument()
  expect(screen.getByText('Fix')).toBeInTheDocument()
})

test('step control cycles none → tried → worked → failed → none', () => {
  const onFeedback = vi.fn()
  const cause = causeWith()
  const { rerender } = render(
    <Intl locale="en"><CauseCard cause={cause} index={2} sources={[src]} onFeedback={onFeedback} /></Intl>,
  )
  const controls = screen.getAllByRole('button', { name: /Step 2/ })
  expect(controls).toHaveLength(1) // feedback is on fix steps only
  fireEvent.click(controls[0])
  expect(onFeedback).toHaveBeenLastCalledWith({ causeIndex: 2, stepIndex: 1, outcome: 'tried' })

  for (const [from, to] of [['tried', 'worked'], ['worked', 'failed'], ['failed', null]] as const) {
    rerender(
      <Intl locale="en">
        <CauseCard cause={cause} index={2} sources={[src]} feedback={[{ causeIndex: 2, stepIndex: 1, outcome: from }]} onFeedback={onFeedback} />
      </Intl>,
    )
    fireEvent.click(screen.getByRole('button', { name: /Step 2/ }))
    expect(onFeedback).toHaveBeenLastCalledWith({ causeIndex: 2, stepIndex: 1, outcome: to })
  }
})

test('step control shows the saved outcome in Hebrew', () => {
  render(
    <Intl locale="he">
      <CauseCard cause={causeWith()} index={0} sources={[src]} feedback={[{ causeIndex: 0, stepIndex: 0, outcome: 'worked' }]} onFeedback={() => {}} />
    </Intl>,
  )
  expect(screen.getByText('עבד')).toBeInTheDocument()
})

test('"Copy fix steps" copies the numbered fix list, and each step has its own copy', async () => {
  const writeText = vi.fn(async () => {})
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  render(
    <Intl locale="en">
      <CauseCard cause={causeWith()} index={0} sources={[src]} onFeedback={() => {}} />
    </Intl>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Copy fix steps' }))
  await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('1. Switch the mail method to O365\n2. Re-send the invoice'))
  // 1 confirm step + 2 fix steps, each with an icon-only Copy button.
  expect(screen.getAllByRole('button', { name: 'Copy' })).toHaveLength(3)
})

test('a cited step shows what the source says, inline', () => {
  const quoted = causeWith()
  quoted.fix[0] = { ...quoted.fix[0], quote: 'Options Menu > Mail > Mail Options > Gmail/Office 365 > Mail Settings' }
  render(
    <Intl locale="en">
      <CauseCard cause={quoted} index={0} sources={[src]} onFeedback={() => {}} />
    </Intl>,
  )
  expect(screen.getAllByText('What the source says').length).toBeGreaterThan(0)
  expect(screen.getByText('Options Menu > Mail > Mail Options > Gmail/Office 365 > Mail Settings')).toBeInTheDocument()
})

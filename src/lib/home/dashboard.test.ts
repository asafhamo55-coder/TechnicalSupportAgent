import { expect, test } from 'vitest'
import { buildDashboard, caseTitle, type DashCaseRow } from './dashboard'

const c = (id: string, created_at: string, status: DashCaseRow['status'] = 'open'): DashCaseRow => ({
  id,
  created_at,
  title: `Case ${id}`,
  body: 'body',
  status,
})

test('open cases without a diagnosis wait for Claude, newest first; closed cases are left out', () => {
  const d = buildDashboard([c('a', '2026-12-01'), c('b', '2026-12-03'), c('x', '2026-12-04', 'resolved')], [], [])
  expect(d.waiting.map((i) => i.id)).toEqual(['b', 'a'])
  expect(d.waiting.every((i) => i.nextStep === 'analyze')).toBe(true)
  expect(d.inProgress).toEqual([])
  expect(d.readyToSave).toEqual([])
})

test('next step follows the feedback on the latest diagnosis only', () => {
  const cases = [c('try', '2026-12-01'), c('cont', '2026-12-01'), c('save', '2026-12-01', 'diagnosing')]
  const diagnoses = [
    { id: 'd-try', case_id: 'try', created_at: '2026-12-02' },
    { id: 'd-cont', case_id: 'cont', created_at: '2026-12-02' },
    { id: 'd-old', case_id: 'save', created_at: '2026-12-02' },
    { id: 'd-save', case_id: 'save', created_at: '2026-12-03' },
  ]
  const feedback = [
    { case_id: 'cont', diagnosis_id: 'd-cont', outcome: 'failed' as const, created_at: '2026-12-05' },
    { case_id: 'try', diagnosis_id: 'other', outcome: 'worked' as const, created_at: '2026-12-02' },
    { case_id: 'save', diagnosis_id: 'd-old', outcome: 'failed' as const, created_at: '2026-12-02' },
    { case_id: 'save', diagnosis_id: 'd-save', outcome: 'worked' as const, created_at: '2026-12-04' },
    { case_id: 'save', diagnosis_id: 'd-save', outcome: 'tried' as const, created_at: '2026-12-04' },
  ]
  const d = buildDashboard(cases, diagnoses, feedback)
  const step = Object.fromEntries(d.inProgress.map((i) => [i.id, i.nextStep]))
  expect(step).toEqual({ try: 'try', cont: 'continue', save: 'save' })
  expect(d.readyToSave.map((i) => i.id)).toEqual(['save'])
  expect(d.readyToSave[0]).toMatchObject({ worked: 1, tried: 2 })
})

test('in-progress cases are ordered by last activity (a fresh tick moves a case to the top)', () => {
  const cases = [c('old', '2026-11-01'), c('new', '2026-12-10')]
  const diagnoses = [
    { id: 'd1', case_id: 'old', created_at: '2026-11-02' },
    { id: 'd2', case_id: 'new', created_at: '2026-12-11' },
  ]
  const feedback = [{ case_id: 'old', diagnosis_id: 'd1', outcome: 'tried' as const, created_at: '2026-12-15' }]
  const d = buildDashboard(cases, diagnoses, feedback)
  expect(d.inProgress.map((i) => i.id)).toEqual(['old', 'new'])
  expect(d.inProgress[0].lastActivity).toBe('2026-12-15')
})

test('caseTitle falls back to the first line of the ticket', () => {
  expect(caseTitle({ title: null, body: '  Mail fails\nmore' })).toBe('Mail fails')
  expect(caseTitle({ title: 'Short', body: 'x' })).toBe('Short')
})

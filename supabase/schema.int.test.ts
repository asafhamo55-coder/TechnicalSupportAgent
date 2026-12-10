import { afterAll, beforeAll, expect, test } from 'vitest'
import { createTestUser, deleteTestUsers, type TestUser } from '@/lib/supabase/testing'

let a: TestUser | undefined
let b: TestUser | undefined

beforeAll(async () => {
  a = await createTestUser()
  b = await createTestUser()
})

afterAll(async () => {
  await deleteTestUsers(a, b)
})

test('RLS: user B cannot see user A cases', async () => {
  const inserted = await a!.client
    .from('cases')
    .insert({ owner_id: a!.id, body: 'SMTP 535 5.7.3 when sending mail', locale: 'en' })
    .select('id')
    .single()
  expect(inserted.error).toBeNull()

  const own = await a!.client.from('cases').select('id')
  expect(own.error).toBeNull()
  expect(own.data).toHaveLength(1)

  const other = await b!.client.from('cases').select('id')
  expect(other.error).toBeNull()
  expect(other.data).toHaveLength(0)
})

test('RLS: a user cannot insert rows owned by someone else', async () => {
  const res = await b!.client.from('cases').insert({ owner_id: a!.id, body: 'spoof', locale: 'en' })
  expect(res.error).not.toBeNull()
})

test('owner_id defaults to the signed-in user', async () => {
  const res = await b!.client.from('cases').insert({ body: 'no owner given', locale: 'he' }).select('owner_id').single()
  expect(res.error).toBeNull()
  expect(res.data?.owner_id).toBe(b!.id)
})

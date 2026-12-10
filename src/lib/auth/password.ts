import { z } from 'zod'

export const MIN_PASSWORD_LENGTH = 10

export const NewPassword = z
  .object({ password: z.string().min(MIN_PASSWORD_LENGTH).max(200), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })

import { z } from 'zod'
import { MIN_PASSWORD_LENGTH } from './password-rules'

export { MIN_PASSWORD_LENGTH }

export const NewPassword = z
  .object({ password: z.string().min(MIN_PASSWORD_LENGTH).max(200), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })

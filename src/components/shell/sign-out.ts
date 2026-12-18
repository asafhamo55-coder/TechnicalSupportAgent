'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createServerClient } from '@/lib/supabase/server'

// Route conventions §B. Sign-out is a form action typed `Promise<never>`: every path ends in the
// redirect to the sign-in page, so the result union collapses to that redirect.
// Sign-out always calls Supabase signOut, whoever (if anyone) the session belongs to: deciding from
// getUser() first would skip it whenever that read fails (expired token, network), leaving the
// cookies in place. signOut with no session is harmless.
// The redirect is called after the try/catch, so NEXT_REDIRECT is never swallowed, and a failure
// is logged server-side and never surfaces as a thrown error.
// P-056: the palette's "recent" list (localStorage, client only) is cleared by the form's client
// flow in AppHeader.tsx (`onSubmit` -> `clearRecent()`), since a server action cannot reach it.
const Locale = z.enum(['he', 'en'])
type Locale = z.infer<typeof Locale>
/** The language to land in: the form's locale when valid, Hebrew otherwise. Never throws. */
const localeOf = (form: FormData): Locale => {
  const parsed = Locale.safeParse(form.get('locale'))
  return parsed.success ? parsed.data : 'he'
}

/** Ends the Supabase session and lands on the sign-in page in the current language. */
export async function signOutAction(form: FormData): Promise<never> {
  const locale = localeOf(form)
  try {
    const supabase = await createServerClient()
    const { error } = await supabase.auth.signOut()
    if (error) console.error('sign out failed', error.message)
  } catch (e) {
    console.error('sign out failed', e)
  }
  redirect(`/${locale}/login`)
}

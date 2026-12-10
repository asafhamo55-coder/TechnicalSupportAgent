'use server'

import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'

/** Ends the Supabase session and lands on the sign-in page in the current language. */
export async function signOutAction(form: FormData): Promise<never> {
  const locale = form.get('locale') === 'en' ? 'en' : 'he'
  const supabase = await createServerClient()
  await supabase.auth.signOut()
  redirect(`/${locale}/login`)
}

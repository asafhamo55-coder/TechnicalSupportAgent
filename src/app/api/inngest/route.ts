import { serve } from 'inngest/next'
import { inngest } from '@/inngest/client'
import { functions } from '@/inngest/functions'

// The dev portal sync fetches and embeds ~160 pages in one step.
export const maxDuration = 300

export const { GET, POST, PUT } = serve({ client: inngest, functions })

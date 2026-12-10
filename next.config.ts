import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const nextConfig: NextConfig = {
  // The playbooks-seed Inngest function reads Markdown playbooks from disk at runtime.
  outputFileTracingIncludes: {
    '/api/inngest': ['./src/lib/ai/playbooks/*.md'],
  },
}

export default withNextIntl(nextConfig)

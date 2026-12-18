import type { NextConfig } from 'next'
import { execSync } from 'node:child_process'
import createNextIntlPlugin from 'next-intl/plugin'
import pkg from './package.json' with { type: 'json' }

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

// Shown at the bottom of every page so Asaf can tell which release he is on.
function commitSha(): string {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return ''
  }
}

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    NEXT_PUBLIC_APP_RELEASED_AT: new Date().toISOString(),
    NEXT_PUBLIC_APP_COMMIT: commitSha().slice(0, 7),
  },
  // Tickets have no length limit; the default 1 MB server-action body would cut long pasted threads.
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
  // The playbooks-seed Inngest function reads Markdown playbooks from disk at runtime.
  outputFileTracingIncludes: {
    '/api/inngest': ['./src/lib/ai/playbooks/*.md'],
  },
}

export default withNextIntl(nextConfig)

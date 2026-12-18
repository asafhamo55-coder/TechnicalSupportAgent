import type { Instrumentation } from 'next'

export function register() {}

/**
 * Every uncaught server error (pages, server actions, route handlers) is recorded once, under the
 * same digest the error boundary shows the user as the error reference. Only the scrubbed message and
 * the route pattern are kept; the request (headers, body, query) is never read.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, _request, context) => {
  // The imports stay inside this branch so the edge (middleware) bundle does not carry the logger.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { recordServerError } = await import('./lib/errors/server')
    await recordServerError(err, context.routePath)
  }
}

/**
 * Supabase's free plan pauses a project after a week without activity, which takes the app down.
 * A daily cron reads one row so the project always counts as active.
 */
export function isAuthorizedCron(authorization: string | null, secret: string | undefined): boolean {
  // Without a configured secret the route stays closed rather than open to anyone.
  return Boolean(secret) && authorization === `Bearer ${secret}`
}

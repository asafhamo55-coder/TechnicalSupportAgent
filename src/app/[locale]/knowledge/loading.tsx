import { KnowledgeSkeleton } from '@/components/system/RouteSkeletons'
import { LoadingLabel } from '@/components/system/LoadingLabel'

/** Shown instantly on navigation while the page renders on the server; same shape as the page. */
export default function Loading() {
  return <KnowledgeSkeleton label={<LoadingLabel />} />
}

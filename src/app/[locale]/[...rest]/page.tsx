import { notFound } from 'next/navigation'

/** Any unknown path under a locale ("/he/nope") renders the localised 404 inside the app shell. */
export default function UnknownPage() {
  notFound()
}

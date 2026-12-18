import { Fragment } from 'react'
import { splitBidiRuns, type BidiRun } from '@/lib/text/bidi'

function Runs({ runs }: { runs: BidiRun[] }) {
  return (
    <>
      {runs.map((r, i) =>
        r.ltr ? (
          <bdi key={i} dir="ltr">
            {r.text}
          </bdi>
        ) : r.quoted ? (
          // A quoted button name stays one unit: isolated and never broken across lines.
          <bdi key={i} dir="rtl" className="whitespace-nowrap">
            <Runs runs={r.children ?? []} />
          </bdi>
        ) : (
          <Fragment key={i}>{r.text}</Fragment>
        ),
      )}
    </>
  )
}

/**
 * Text whose Latin/code runs are isolated left-to-right, so error codes, versions and English names
 * keep their order inside a Hebrew sentence. Plain text otherwise.
 */
export function BidiText({ text }: { text: string }) {
  return <Runs runs={splitBidiRuns(text)} />
}

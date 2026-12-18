import { Fragment } from 'react'
import { useTranslations } from 'next-intl'
import { inlineParts, plainText, type ArticleBlock, type ListItem } from '@/lib/knowledge/article'
import type { KnowledgeImageView } from '@/lib/knowledge/image-view'
import { BidiText } from '@/components/common/BidiText'
import { CopyButton } from '@/components/common/CopyButton'
import { cn } from '@/ui/lib/cn'
import { ScreenshotFigure } from './ScreenshotFigure'

export type PlacedBlock = ArticleBlock | { kind: 'figure'; image: KnowledgeImageView; n: number }

/** Inline code, bold and safe links, as React text (never HTML). */
export function InlineText({ text }: { text: string }) {
  return (
    <>
      {inlineParts(text).map((p, i) =>
        p.kind === 'code' ? (
          <code key={i} dir="ltr" className="rounded bg-subtle px-1 py-0.5 font-mono text-[0.9em] text-foreground">
            {p.text}
          </code>
        ) : p.kind === 'strong' ? (
          <strong key={i} className="font-semibold text-foreground">
            <BidiText text={p.text} />
          </strong>
        ) : p.kind === 'link' ? (
          <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4">
            <BidiText text={p.text} />
          </a>
        ) : (
          <Fragment key={i}>
            <BidiText text={p.text} />
          </Fragment>
        ),
      )}
    </>
  )
}

const HEADING_CLASS: Record<number, string> = {
  1: 'text-xl font-semibold',
  2: 'text-lg font-semibold',
  3: 'text-base font-semibold',
}

function Step({ item, ordered }: { item: ListItem; ordered: boolean }) {
  const t = useTranslations('library.article')
  const numbered = ordered && item.n !== undefined && item.depth === 0
  return (
    <li className={cn('flex items-start gap-2', item.depth > 0 && 'ms-9')}>
      {numbered ? (
        <span aria-hidden className="num mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-sm font-semibold text-primary">
          {item.n}
        </span>
      ) : (
        <span aria-hidden className="mt-3 size-1.5 shrink-0 rounded-full bg-border-strong" />
      )}
      <p className="min-w-0 flex-1 py-0.5 text-base leading-7 text-foreground [overflow-wrap:anywhere]">
        {numbered ? <span className="sr-only">{item.n}. </span> : null}
        <InlineText text={item.text} />
      </p>
      {numbered ? <CopyButton text={plainText(item.text)} label={t('copyStep', { n: item.n! })} iconOnly /> : null}
    </li>
  )
}

/** The article text with its screenshots placed at their markers. */
export function ArticleBody({ blocks }: { blocks: PlacedBlock[] }) {
  const t = useTranslations('library.article')
  return (
    <div className="flex flex-col gap-4">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'heading': {
            const Tag = (b.level <= 1 ? 'h2' : b.level === 2 ? 'h3' : 'h4') as 'h2'
            return (
              <Tag key={i} id={b.id} className={cn('scroll-mt-24 pt-2 tracking-[-0.01em] text-foreground', HEADING_CLASS[Math.min(b.level, 3)])}>
                <InlineText text={b.text} />
              </Tag>
            )
          }
          case 'paragraph':
            return (
              <p key={i} className="text-base leading-7 text-foreground [overflow-wrap:anywhere]">
                <InlineText text={b.text} />
              </p>
            )
          case 'list': {
            const List = b.ordered ? 'ol' : 'ul'
            return (
              <List key={i} className="flex flex-col gap-2">
                {b.items.map((item, j) => (
                  <Step key={j} item={item} ordered={b.ordered} />
                ))}
              </List>
            )
          }
          case 'code':
            return (
              <pre key={i} dir="ltr" className="overflow-x-auto rounded-lg border border-border bg-subtle p-3 font-mono text-sm leading-6 text-foreground">
                <code>{b.text}</code>
              </pre>
            )
          case 'figure':
            return <ScreenshotFigure key={i} image={b.image} label={t('screenshot', { n: b.n })} />
          default:
            return null
        }
      })}
    </div>
  )
}

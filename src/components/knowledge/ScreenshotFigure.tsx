'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Maximize2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { imageSize, type KnowledgeImageView } from '@/lib/knowledge/image-view'
import { Dialog, DialogContent } from '@/ui/components/Dialog'
import { BidiText } from '@/components/common/BidiText'
import { cn } from '@/ui/lib/cn'

/**
 * A knowledge screenshot: its box is reserved from the stored width/height (no layout shift), the file
 * loads lazily, and a tap opens it full size in a dialog with its caption. Signed URLs are short-lived:
 * when one has expired, the page is refreshed once to get fresh links.
 */
export function ScreenshotFigure({
  image,
  label,
  size = 'full',
  showCaption = true,
  className,
}: {
  image: KnowledgeImageView
  /** "Screenshot 3": the name when the picture has no caption. */
  label: string
  size?: 'full' | 'thumb'
  showCaption?: boolean
  className?: string
}) {
  const t = useTranslations('library.article')
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const refreshed = useRef(false)
  if (!image.url) return null
  const { width, height } = imageSize(image)
  const name = image.caption || label
  const onError = () => {
    if (refreshed.current) return
    refreshed.current = true
    router.refresh()
  }

  return (
    <figure className={cn('flex flex-col gap-1.5', size === 'thumb' ? 'w-full max-w-[18rem]' : 'w-full', className)}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('enlarge', { label: name })}
        className="group relative block w-full overflow-hidden rounded-lg border border-border bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs, not optimisable */}
        <img
          src={image.url}
          alt={name}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
          onError={onError}
          className="size-full object-contain"
        />
        <span
          aria-hidden
          className="absolute end-2 top-2 inline-flex size-8 items-center justify-center rounded-md bg-surface/90 text-foreground-secondary opacity-80 shadow-xs transition-opacity group-hover:opacity-100"
        >
          <Maximize2 className="size-4" />
        </span>
      </button>
      {showCaption && image.caption ? (
        <figcaption dir="auto" className="text-sm text-muted [overflow-wrap:anywhere]">
          <BidiText text={image.caption} />
        </figcaption>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        {open ? (
          <DialogContent title={<BidiText text={name} />} size="xl">
            {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs, not optimisable */}
            <img
              src={image.url}
              alt={name}
              width={width}
              height={height}
              className="mx-auto h-auto max-h-[75dvh] w-auto max-w-full rounded-md object-contain"
            />
          </DialogContent>
        ) : null}
      </Dialog>
    </figure>
  )
}

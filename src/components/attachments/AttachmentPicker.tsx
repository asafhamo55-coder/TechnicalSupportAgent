'use client'

import { useEffect, useId, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { ImagePlus, Loader2, ShieldCheck, TriangleAlert, X } from 'lucide-react'
import { Alert } from '@/ui/components/Alert'
import { Button } from '@/ui/components/Button'
import { cn } from '@/ui/lib/cn'
import { prepareImage, type PreparedImage } from '@/lib/attachments/browser'
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_ATTACHMENTS_PER_CASE,
  isAcceptedImageType,
  partitionAttachments,
  type RejectReason,
} from '@/lib/attachments/rules'
import { SignInExpired } from '@/components/common/SignInExpired'

// The full-size viewer (a dialog) loads on first use, not with the page.
const ImageZoom = dynamic(() => import('./ImageZoom').then((m) => m.ImageZoom), { ssr: false })

export type PickerItem = {
  key: string
  name: string
  /** Object URL (not yet uploaded) or a short-lived signed URL. */
  src: string | null
  busy?: boolean
  failed?: boolean
}

/** 'signedOut': the session expired mid-upload; shown once as a sign-in-again prompt, not per file. */
export type Rejection = { name: string; reason: RejectReason | 'error' | 'signedOut' }

/** Image files on the clipboard (a screenshot copied with the OS shortcut arrives as one `image.png`). */
export function clipboardImages(data: DataTransfer | null): File[] {
  if (!data) return []
  const files: File[] = []
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind !== 'file') continue
    const f = item.getAsFile()
    if (f && f.type.startsWith('image/')) files.push(f)
  }
  if (files.length === 0) for (const f of Array.from(data.files ?? [])) if (f.type.startsWith('image/')) files.push(f)
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  // Pasted screenshots are all called "image.png"; give them distinguishable names.
  return files.map((f, i) =>
    /^image\.(png|jpe?g|gif|webp)$/i.test(f.name) || !f.name
      ? new File([f], `screenshot-${stamp}${files.length > 1 ? `-${i + 1}` : ''}.${f.type.split('/')[1] === 'jpeg' ? 'jpg' : f.type.split('/')[1]}`, { type: f.type })
      : f,
  )
}

/**
 * Screenshot picker: drag & drop, click to choose, and paste (Ctrl/Cmd+V anywhere on the page).
 * Validates type and count, scales very large images down, checks size, then hands the accepted
 * images to `onAdd`. Thumbnails open full size; each has a remove button.
 */
export function AttachmentPicker({
  items,
  onAdd,
  onRemove,
  rejections = [],
  onDismissRejections,
  note,
  disabled,
  className,
}: {
  items: PickerItem[]
  onAdd: (images: PreparedImage[]) => void
  onRemove: (key: string) => void
  /** Upload failures reported by the parent, shown with the picker's own rejections. */
  rejections?: Rejection[]
  /** Clears the parent's `rejections` when the warning is dismissed. */
  onDismissRejections?: () => void
  note?: React.ReactNode
  disabled?: boolean
  className?: string
}) {
  const t = useTranslations('attachments')
  const tErrors = useTranslations('errors')
  const inputRef = useRef<HTMLInputElement>(null)
  const headingId = useId()
  const [dragging, setDragging] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [rejected, setRejected] = useState<Rejection[]>([])
  const [viewing, setViewing] = useState<PickerItem | null>(null)
  const full = items.length >= MAX_ATTACHMENTS_PER_CASE

  // Latest values for the document-level paste listener, without re-subscribing on every render.
  const live = useRef({ count: items.length, disabled, onAdd })
  live.current = { count: items.length, disabled, onAdd }

  async function addFiles(files: File[]) {
    if (files.length === 0 || live.current.disabled) return
    setPreparing(true)
    try {
      // Scale first (only images we accept), then check size and the per-case limit.
      const prepared = await Promise.all(
        files.map(async (f) => (isAcceptedImageType(f.type) ? await prepareImage(f) : { file: f })),
      )
      const { accepted, rejected: bad } = partitionAttachments(
        live.current.count,
        prepared.map((p) => ({ type: p.file.type, size: p.file.size, p })),
      )
      // A warning stays until it is dismissed or replaced by the next rejection: a later successful
      // add must not silently clear it.
      if (bad.length) setRejected(bad.map((r) => ({ name: r.file.p.file.name, reason: r.reason })))
      if (accepted.length) live.current.onAdd(accepted.map((a) => a.p))
    } finally {
      setPreparing(false)
    }
  }
  const add = useRef(addFiles)
  add.current = addFiles

  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const images = clipboardImages(e.clipboardData)
      if (images.length === 0) return
      // Keep a normal text paste working when the clipboard carries text as well (e.g. from Word).
      if (!e.clipboardData?.getData('text/plain')) e.preventDefault()
      void add.current(images)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [])

  const all = [...rejected, ...rejections]
  const signedOut = all.some((r) => r.reason === 'signedOut')
  const shown = all.filter((r): r is { name: string; reason: RejectReason | 'error' } => r.reason !== 'signedOut')

  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 id={headingId} className="text-sm font-semibold text-foreground">
          {t('title')}
        </h3>
        {/* Follows the locale ("2 of 8" / "2 מתוך 8"); forcing ltr reversed the Hebrew order. */}
        <span className="num text-xs text-muted">{t('count', { count: items.length, max: MAX_ATTACHMENTS_PER_CASE })}</span>
      </div>

      {!full && (
        <div
          data-testid="attachment-dropzone"
          onDragOver={(e) => {
            if (disabled || !Array.from(e.dataTransfer.types).includes('Files')) return
            e.preventDefault()
            e.dataTransfer.dropEffect = 'copy'
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            void addFiles(Array.from(e.dataTransfer.files))
          }}
          className={cn(
            'flex flex-col items-center gap-2 rounded-lg border border-dashed border-border-strong bg-subtle/40 px-4 py-4 text-center transition-colors',
            dragging && 'border-primary bg-primary-subtle',
          )}
        >
          <span className="text-sm text-foreground-secondary">{dragging ? t('dropActive') : t('drop')}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<ImagePlus />}
            loading={preparing}
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            {t('choose')}
          </Button>
          <span className="text-xs text-muted">{t('pasteHint')}</span>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            multiple
            hidden
            aria-label={t('choose')}
            onChange={(e) => {
              void addFiles(Array.from(e.target.files ?? []))
              e.target.value = ''
            }}
          />
        </div>
      )}

      {items.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {items.map((it) => (
            <li
              key={it.key}
              className={cn(
                'relative aspect-square overflow-hidden rounded-lg border bg-subtle',
                it.failed ? 'border-danger' : 'border-border',
              )}
            >
              <button
                type="button"
                className="block size-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                aria-label={t('view', { name: it.name })}
                disabled={!it.src}
                onClick={() => setViewing(it)}
              >
                {it.src ? (
                  // eslint-disable-next-line @next/next/no-img-element -- object/signed URLs, not optimisable
                  <img src={it.src} alt="" className="size-full object-cover" />
                ) : (
                  <span className="flex size-full items-center justify-center p-1 text-xs text-muted">{it.name}</span>
                )}
              </button>
              {(it.busy || it.failed) && (
                <span
                  className={cn(
                    'pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 px-1 py-0.5 text-[11px] font-medium',
                    it.failed ? 'bg-danger-subtle text-danger' : 'bg-elevated/85 text-foreground-secondary',
                  )}
                >
                  {it.busy ? <Loader2 aria-hidden className="size-3 animate-spin motion-reduce:animate-none" /> : <TriangleAlert aria-hidden className="size-3" />}
                  {it.busy ? t('uploading') : t('failed')}
                </span>
              )}
              <Button
                type="button"
                variant="secondary"
                size="icon-xs"
                className="absolute end-1 top-1 rounded-full opacity-90"
                aria-label={t('remove', { name: it.name })}
                disabled={it.busy}
                icon={<X />}
                onClick={() => onRemove(it.key)}
              />
            </li>
          ))}
        </ul>
      )}

      {signedOut && <SignInExpired />}
      {shown.length > 0 && (
        <Alert
          variant="warning"
          actions={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setRejected([])
                onDismissRejections?.()
              }}
            >
              {tErrors('dismiss')}
            </Button>
          }
        >
          <ul className="flex flex-col gap-0.5">
            {shown.map((r, i) => (
              <li key={i}>{t(`rejected.${r.reason}`, { name: r.name, max: MAX_ATTACHMENTS_PER_CASE })}</li>
            ))}
          </ul>
        </Alert>
      )}

      <p className="flex items-start gap-1.5 text-xs text-muted">
        <ShieldCheck aria-hidden className="mt-px size-3.5 shrink-0" />
        <span>
          {t('privacy')}
          {note ? <> {note}</> : null}
        </span>
      </p>

      {viewing && <ImageZoom name={viewing.name} src={viewing.src} onClose={() => setViewing(null)} />}
    </section>
  )
}

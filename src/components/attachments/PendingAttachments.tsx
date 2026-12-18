'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { uploadAttachment, type PreparedImage } from '@/lib/attachments/browser'
import { AttachmentPicker, type PickerItem } from './AttachmentPicker'

type Pending = PickerItem & { img: PreparedImage }

/**
 * Screenshots picked on the new-ticket page, before the case exists. They stay in the browser
 * (object URLs) and `uploadAll(caseId)` sends them once the case has been created.
 */
export function usePendingAttachments() {
  const [items, setItems] = useState<Pending[]>([])
  const [uploading, setUploading] = useState(false)
  const latest = useRef(items)
  latest.current = items

  useEffect(() => () => latest.current.forEach((i) => i.src && URL.revokeObjectURL(i.src)), [])

  const add = useCallback((images: PreparedImage[]) => {
    setItems((cur) => [
      ...cur,
      ...images.map((img) => {
        const src = URL.createObjectURL(img.file)
        return { key: src, name: img.file.name, src, img }
      }),
    ])
  }, [])

  const remove = useCallback((key: string) => {
    setItems((cur) => {
      const gone = cur.find((i) => i.key === key)
      if (gone?.src) URL.revokeObjectURL(gone.src)
      return cur.filter((i) => i.key !== key)
    })
  }, [])

  /** Uploads every picked image to the new case, one at a time. Returns how many were stored. */
  const uploadAll = useCallback(async (caseId: string): Promise<number> => {
    const list = latest.current
    if (list.length === 0) return 0
    setUploading(true)
    setItems((cur) => cur.map((i) => ({ ...i, busy: true })))
    let stored = 0
    for (const it of list) {
      const res = await uploadAttachment(caseId, it.img).catch(() => ({ ok: false as const }))
      if (res.ok) stored++
    }
    setUploading(false)
    return stored
  }, [])

  return { items, uploading, add, remove, uploadAll }
}

export function PendingAttachments({
  state,
  disabled,
}: {
  state: ReturnType<typeof usePendingAttachments>
  disabled?: boolean
}) {
  const t = useTranslations('attachments')
  return (
    <AttachmentPicker
      items={state.items}
      onAdd={state.add}
      onRemove={state.remove}
      disabled={disabled || state.uploading}
      note={state.items.length > 0 ? t('pendingNote') : undefined}
    />
  )
}

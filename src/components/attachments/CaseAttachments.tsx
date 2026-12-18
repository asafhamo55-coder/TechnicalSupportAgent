'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { listAttachmentsAction, removeAttachmentAction } from '@/lib/attachments/actions'
import { uploadAttachment, type PreparedImage } from '@/lib/attachments/browser'
import type { AttachmentView } from '@/lib/attachments/repo'
import { SIGNED_URL_SECONDS } from '@/lib/attachments/rules'
import { isSignedOut } from '@/lib/auth/session'
import { SignInExpired } from '@/components/common/SignInExpired'
import { AttachmentPicker, type PickerItem, type Rejection } from './AttachmentPicker'

type Item = PickerItem & { serverId?: string }

const fromView = (v: AttachmentView): Item => ({ key: v.id, serverId: v.id, name: v.filename, src: v.url })

/** Screenshots on an existing case: uploads right away; signed URLs are refreshed before they expire. */
export function CaseAttachments({ caseId, className }: { caseId: string; className?: string }) {
  const t = useTranslations('attachments')
  const router = useRouter()
  const [items, setItems] = useState<Item[]>([])
  const [failures, setFailures] = useState<Rejection[]>([])
  const [loadFailed, setLoadFailed] = useState(false)
  const [signedOut, setSignedOut] = useState(false)
  const objectUrls = useRef(new Set<string>())

  useEffect(() => {
    let live = true
    const load = () =>
      listAttachmentsAction(caseId)
        .then((res) => {
          if (!live) return
          if (isSignedOut(res)) return setSignedOut(true)
          if (!res.ok) return setLoadFailed(true)
          setLoadFailed(false)
          // Keep in-flight and failed local items; replace the uploaded ones with fresh URLs.
          setItems((cur) => [...res.attachments.map(fromView), ...cur.filter((i) => !i.serverId)])
        })
        .catch(() => live && setLoadFailed(true))
    void load()
    const id = setInterval(load, (SIGNED_URL_SECONDS - 120) * 1000)
    const urls = objectUrls.current
    return () => {
      live = false
      clearInterval(id)
      for (const u of urls) URL.revokeObjectURL(u)
    }
  }, [caseId])

  async function onAdd(images: PreparedImage[]) {
    // Earlier failures stay visible until dismissed or replaced by this batch's first failure.
    let firstFailure = true
    const pending = images.map((img) => {
      const src = URL.createObjectURL(img.file)
      objectUrls.current.add(src)
      return { img, item: { key: `local-${src}`, name: img.file.name, src, busy: true } as Item }
    })
    setItems((cur) => [...cur, ...pending.map((p) => p.item)])
    let added = false
    // One at a time, so the per-case limit is checked against what is really stored.
    for (const { img, item } of pending) {
      let res: Awaited<ReturnType<typeof uploadAttachment>>
      try {
        res = await uploadAttachment(caseId, img)
      } catch {
        res = { ok: false, reason: 'error' }
      }
      if (res.ok) {
        added = true
        const view = res.attachment
        setItems((cur) => cur.map((i) => (i.key === item.key ? { ...fromView(view), src: item.src } : i)))
      } else {
        const reason = res.reason
        setItems((cur) => cur.map((i) => (i.key === item.key ? { ...i, busy: false, failed: true } : i)))
        const failure = { name: item.name, reason }
        const replace = firstFailure
        setFailures((f) => (replace ? [failure] : [...f, failure]))
        firstFailure = false
      }
    }
    // The Claude link on the page mentions how many screenshots the case has.
    if (added) router.refresh()
  }

  async function onRemove(key: string) {
    const item = items.find((i) => i.key === key)
    if (!item) return
    if (item.serverId) {
      setItems((cur) => cur.map((i) => (i.key === key ? { ...i, busy: true } : i)))
      // The action never rejects; the catch only covers a network failure reaching it.
      const res = await removeAttachmentAction(item.serverId).catch(() => ({ ok: false as const, error: 'failed' as const }))
      if (!res.ok) {
        setItems((cur) => cur.map((i) => (i.key === key ? { ...i, busy: false } : i)))
        setFailures([{ name: item.name, reason: res.error === 'auth' ? 'signedOut' : 'error' }])
        return
      }
      router.refresh()
    }
    setItems((cur) => cur.filter((i) => i.key !== key))
  }

  return (
    <div className={className}>
      <AttachmentPicker items={items} onAdd={onAdd} onRemove={onRemove} rejections={failures} onDismissRejections={() => setFailures([])} />
      {loadFailed && <p className="mt-2 text-xs text-danger">{t('loadFailed')}</p>}
      {signedOut && <SignInExpired className="mt-2" />}
    </div>
  )
}

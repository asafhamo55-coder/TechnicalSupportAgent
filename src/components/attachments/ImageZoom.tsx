'use client'

import { Dialog, DialogContent } from '@/ui/components/Dialog'

/** Full-size view of one screenshot. Loaded on demand by AttachmentPicker (keeps the dialog code off the page). */
export function ImageZoom({ name, src, onClose }: { name: string; src: string | null; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={name} size="xl">
        {src && (
          // eslint-disable-next-line @next/next/no-img-element -- object/signed URLs, not optimisable
          <img src={src} alt={name} className="mx-auto h-auto max-h-[75dvh] w-auto max-w-full rounded-md object-contain" />
        )}
      </DialogContent>
    </Dialog>
  )
}

import { cn } from '@/ui/lib/cn'

/** One key cap. Always LTR, so "Ctrl" and "⌘" read the same way inside Hebrew text. */
export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      dir="ltr"
      className={cn(
        'inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-border-strong bg-subtle px-1.5 font-sans text-xs font-medium text-foreground-secondary',
        className,
      )}
    >
      {children}
    </kbd>
  )
}

/** A key sequence ("G then H") or a chord ("Ctrl + K"). */
export function Keys({ keys, then, chord }: { keys: string[]; then?: string; chord?: boolean }) {
  return (
    // A chord reads left to right ("Ctrl + K") in both languages; a sequence follows the text direction.
    <span dir={chord ? 'ltr' : undefined} className="inline-flex shrink-0 items-center gap-1 text-xs text-foreground-secondary">
      {keys.map((k, i) => (
        <span key={`${k}-${i}`} className="inline-flex items-center gap-1">
          {i > 0 && <span>{chord ? '+' : then}</span>}
          <Kbd>{k}</Kbd>
        </span>
      ))}
    </span>
  )
}

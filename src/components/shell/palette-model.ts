/**
 * Command palette model: filtering and the "recent" list. Framework-free so it is unit testable.
 */

export type PaletteGroup = 'recent' | 'actions' | 'goTo' | 'cases' | 'knowledge' | 'preferences'

export type PaletteItem = {
  /** Unique across the palette: "cmd:home", "case:<uuid>", "kb:<uuid>". */
  id: string
  label: string
  group: PaletteGroup
  /** Extra words that match (synonyms, the other language's name). */
  keywords?: string
  href?: string
  /** Opens in a new tab (a source outside the app). */
  external?: boolean
  /** Display-only key hint, e.g. ['G', 'H']. */
  shortcut?: string[]
  /** One muted line after the label (status · date). */
  meta?: string
  /** Kept in "recent" after being chosen. Preferences are not. */
  remember?: boolean
}

/** Lower-case, no Hebrew points or Latin accents, Hebrew final letters folded, single spaces. */
export function normalize(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-֑ͯ-ׇ]/g, '')
    .replace(/[ךםןףץ]/g, (c) => ({ ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' })[c] ?? c)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/**
 * How well `item` matches `query` (0 = no match). Every query word must match: a word of the label
 * that starts with it scores highest, then a keyword that starts with it, then any substring.
 */
export function scoreItem(item: Pick<PaletteItem, 'label' | 'keywords'>, query: string): number {
  const q = normalize(query)
  if (!q) return 1
  const label = normalize(item.label)
  const labelWords = label.split(' ')
  const keywordWords = normalize(item.keywords ?? '').split(' ').filter(Boolean)
  let score = 0
  for (const token of q.split(' ')) {
    if (labelWords.some((w) => w.startsWith(token))) score += 3
    else if (keywordWords.some((w) => w.startsWith(token))) score += 2
    else if (label.includes(token)) score += 1
    else return 0
  }
  if (label.startsWith(q)) score += 2
  return score
}

/** Items matching `query`, best first; ties keep their original order. An empty query keeps everything. */
export function filterItems<T extends Pick<PaletteItem, 'label' | 'keywords'>>(items: T[], query: string): T[] {
  if (!normalize(query)) return items
  return items
    .map((item, i) => ({ item, i, score: scoreItem(item, query) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.item)
}

/** Groups in display order, dropping empty ones. */
export function groupItems(items: PaletteItem[], order: PaletteGroup[]): Array<[PaletteGroup, PaletteItem[]]> {
  return order.map((g) => [g, items.filter((i) => i.group === g)] as [PaletteGroup, PaletteItem[]]).filter(([, list]) => list.length > 0)
}

// ── Recent ──────────────────────────────────────────────────────────────

export type RecentItem = { id: string; label: string; href: string; external?: boolean }

export const RECENT_KEY = 'palette:recent:v1'
export const RECENT_MAX = 5

/** `item` first, without duplicates, at most `max`. */
export function pushRecent(list: RecentItem[], item: RecentItem, max = RECENT_MAX): RecentItem[] {
  return [item, ...list.filter((r) => r.id !== item.id)].slice(0, max)
}

/** The stored list, ignoring anything malformed (storage is shared with whatever ran before). */
export function parseRecent(raw: string | null): RecentItem[] {
  if (!raw) return []
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    return data
      .filter(
        (r): r is RecentItem =>
          !!r &&
          typeof r === 'object' &&
          typeof (r as RecentItem).id === 'string' &&
          typeof (r as RecentItem).label === 'string' &&
          typeof (r as RecentItem).href === 'string' &&
          // Only same-app paths or http(s) links: never a javascript: URL from tampered storage.
          /^(\/(?!\/)|https?:\/\/)/.test((r as RecentItem).href),
      )
      .slice(0, RECENT_MAX)
      .map((r) => ({ id: r.id, label: r.label, href: r.href, ...(r.external ? { external: true } : {}) }))
  } catch {
    return []
  }
}

export function readRecent(): RecentItem[] {
  try {
    return parseRecent(window.localStorage.getItem(RECENT_KEY))
  } catch {
    return []
  }
}

export function writeRecent(list: RecentItem[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list))
  } catch {
    // Private mode or storage disabled: recent items just don't persist.
  }
}

/**
 * Recent entries as palette items. Commands are re-labelled from the current list (so a language
 * switch shows them in the new language); recent links into the other locale are re-pointed.
 */
export function recentItems(recent: RecentItem[], commands: PaletteItem[], locale: string): PaletteItem[] {
  const byId = new Map(commands.map((c) => [c.id, c]))
  return recent.flatMap((r): PaletteItem[] => {
    if (r.id.startsWith('cmd:')) {
      const c = byId.get(r.id)
      return c ? [{ ...c, id: `recent:${c.id}`, group: 'recent' }] : []
    }
    const href = r.external ? r.href : r.href.replace(/^\/(he|en)(?=\/|$)/, `/${locale}`)
    return [{ id: `recent:${r.id}`, label: r.label, href, external: r.external, group: 'recent', remember: true }]
  })
}

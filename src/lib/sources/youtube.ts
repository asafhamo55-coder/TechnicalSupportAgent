import type { KnowledgeInput } from '@/lib/knowledge/types'
import { detectLanguage, inlineRunner, stepId, type SourceRepo, type StepRunner, type SyncResult, type UpsertFn } from './common'
import { decodeEntities } from './html'
import { imageMarker } from './images'
import { BudgetExceededError, MAX_HTML_BYTES, createPoliteFetcher, readText } from './polite'

/**
 * Priority Software's official YouTube how-to videos (channel @Priority_software), one knowledge item per
 * video: title, description, chapters, thumbnail and the link. Videos are never downloaded and no
 * transcript is read (YouTube's robots.txt disallows /timedtext_video).
 *
 * Source of the list: YouTube's robots.txt disallows /feeds/videos.xml for every agent and its Terms of
 * Service forbid automated access by anything but public search engines, so the channel is NOT crawled.
 * The two "how-to" playlists were read once by hand (2026-12-17) into `YOUTUBE_VIDEOS` below; Asaf can
 * add videos or paste descriptions there. The sync still checks robots.txt on every run and reads the
 * channel's Atom feed only if YouTube ever allows it, merging newer titles/descriptions into the list.
 *
 * Research: docs/research/2026-12-17-more-sources.md
 */

export const YOUTUBE_SOURCE_KEY = 'priority-youtube'
export const YOUTUBE_SOURCE_NAME = 'Priority Software YouTube how-to videos'
export const YOUTUBE_CHANNEL_ID = 'UCuOhaPagwvRNqyf7pVKi57A'
export const YOUTUBE_FEED_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${YOUTUBE_CHANNEL_ID}`

export type YouTubeChapter = { start: string; title: string }
export type YouTubeVideo = {
  id: string
  title: string
  /** The playlist it was found in (or "channel feed"). */
  playlist: string
  duration?: string
  publishedAt?: string
  description?: string
}

const EN_HOWTO = 'Priority ERP How-to videos - Step-by-step guides for users'
const HE_HOWTO = 'Priority ERP סרטוני הדרכה - מדריכים שלב אחר שלב למשתמשים'

/** Hand-collected from the public playlists PLTuskqyFzNyIcs0wIj1DLELwJHalnBesJ (en) and PLTuskqyFzNyLAreD8xt4kqjKYGu66OAs7 (he). */
export const YOUTUBE_VIDEOS: YouTubeVideo[] = [
  { id: '3-4qB_0fyzM', title: 'Pro Tip: Keep Your Charts Visually Clear', playlist: EN_HOWTO, duration: '0:46' },
  { id: 'lLaRU7orvms', title: "Control Your Data: The 'Show Mine' & Hide Feature", playlist: EN_HOWTO, duration: '1:14' },
  { id: 'PN698EWulPE', title: 'Unlock New Potential: Getting Started with Analytics', playlist: EN_HOWTO, duration: '1:28' },
  { id: 'zLNC0hMOOw4', title: 'How to Add Custom Reports to Your Homepage', playlist: EN_HOWTO, duration: '0:39' },
  { id: 'LOh2A8KaSW0', title: 'How to Build a Sales Report for 2026', playlist: EN_HOWTO, duration: '5:24' },
  { id: '5uI6rM8RPws', title: 'Unlock Advanced Data Analysis with Custom Expressions', playlist: EN_HOWTO, duration: '4:28' },
  { id: 'aoC1oMzI7-0', title: 'Better Than Excel: Creating Pivot Reports Fast', playlist: EN_HOWTO, duration: '1:19' },
  { id: 'TuQh8OFIQkQ', title: 'How Priority aiERP can help you: Step-by-Step AI Capabilities Demo', playlist: EN_HOWTO, duration: '1:56' },
  { id: 'tJUcU4yMMsQ', title: 'How to manage your HR lifecycle with Priority ERP', playlist: EN_HOWTO, duration: '0:37' },
  { id: 'KNtX7DYikEc', title: 'How to manage multi-company operations in Priority ERP', playlist: EN_HOWTO, duration: '0:36' },
  { id: 'DlqYodPEb8Y', title: 'How to manage your manufacturing process from end-to-end (production management overview)', playlist: EN_HOWTO, duration: '0:53' },
  { id: 'i_4JRQkZrXc', title: "How to plan more efficient delivery routes with Priority's Advanced Delivery Planning", playlist: EN_HOWTO, duration: '0:33' },
  { id: 'kZWaV_YyC18', title: 'How to optimize mobile delivery management', playlist: EN_HOWTO, duration: '0:31' },
  { id: 'JqDe3P3_obk', title: 'How to streamline supply chain management with Priority ERP', playlist: EN_HOWTO, duration: '1:16' },
  { id: 'nzvCXnXTTHI', title: 'How to manage the lead-to-cash process in Priority ERP', playlist: EN_HOWTO, duration: '0:54' },
  { id: 'TjnwV0KbMPI', title: 'How to manage equipment rentals in Priority ERP', playlist: EN_HOWTO, duration: '0:35' },
  { id: 'YoPZcJywXps', title: 'How to manage projects with real-time visibility in Priority ERP', playlist: EN_HOWTO, duration: '0:39' },
  { id: 'WhuowW35R-o', title: 'How to use self-service analytics in Priority ERP', playlist: EN_HOWTO, duration: '0:36' },
  { id: 'pTRD8AHeQ20', title: 'How to streamline revenue recognition in Priority ERP', playlist: EN_HOWTO, duration: '0:46' },

  { id: 'vCZnQYgDlo4', title: 'וובינר אנליטיקס 2026', playlist: HE_HOWTO, duration: '54:43' },
  { id: 'lcYHsiI3eYQ', title: 'וובינר השקת גרסה 25.1 ללקוחות', playlist: HE_HOWTO, duration: '43:50' },
  { id: 'qH8ymK6BvaQ', title: 'וובינר השקת גרסה 25.1 לשותפים', playlist: HE_HOWTO, duration: '43:59' },
  {
    id: 'PCmruhXwQTg',
    title: 'איך לנהל הצעות מחיר דיגיטליות ב-Priority ERP | מדריך למשתמש',
    playlist: HE_HOWTO,
    duration: '2:01',
    publishedAt: '2025-10-19',
    description: [
      'מדריך מפורט לניהול הצעות מחיר דיגיטליות וקבלת חתימות אלקטרוניות ב-Priority ERP: מהפקת ההצעה ועד לחתימה הדיגיטלית והתיעוד האוטומטי.',
      '',
      '- שליחת הצעות מחיר דיגיטליות',
      '- תהליך חתימה אלקטרונית',
      '- מעקב אוטומטי אחר סטטוס ההצעה',
      '- תיעוד ושמירה בענן',
      '- אישורים אוטומטיים במייל',
    ].join('\n'),
  },
  { id: 'iQ1hlfwUnHc', title: 'מה חדש בגרסה 25 של Priority ERP? AI, מובייל, פורטלים ועוד', playlist: HE_HOWTO, duration: '35:32' },
  {
    id: 'oljCetDEkKU',
    title: 'איך להתחבר למערכת פריוריטי – מדריך התחברות מלא | מיקרוסופט, גוגל, אימייל + פתרון תקלות',
    playlist: HE_HOWTO,
    duration: '2:26',
    publishedAt: '2025-06-29',
    description: [
      'מדריך מלא לשיטות ההתחברות הקיימות לפריוריטי: התחברות עם חשבון מיקרוסופט, חשבון גוגל, כתובת אימייל וסיסמה – כולל הרשמה חדשה ואיפוס סיסמה.',
      '',
      '- התחברות עם חשבון Microsoft',
      '- התחברות עם חשבון Google',
      '- התחברות עם אימייל וסיסמה קיימים',
      '- הרשמה חדשה למשתמשים חדשים',
      '- תהליך איפוס סיסמה – שלב אחר שלב',
      '- פתרונות לתקלות נפוצות בתהליך ההתחברות',
      '',
      'מתאים למשתמשים חדשים, לעובדים שלא זוכרים את פרטי ההתחברות, ללקוחות שעוברים לענן ולמנהלי מערכות מידע שמנחים צוותים.',
    ].join('\n'),
  },
  { id: '-nf7i5p8PjA', title: 'וובינר מעבר שנה בפריוריטי - כולל עדכון שיעור המע"מ', playlist: HE_HOWTO, duration: '28:25' },
  {
    id: 'gbrsoEeQ7Y0',
    title: 'מדריך וידאו: עדכון שיעור המע"מ בפריוריטי',
    playlist: HE_HOWTO,
    duration: '2:16',
    publishedAt: '2024-11-24',
    description: [
      'עדכון אחוז המע"מ במערכת Priority צעד אחר צעד:',
      '',
      '- כניסה למסך הגדרות מע"מ.',
      '- פתיחת שורה חדשה עם שיעור המע"מ המעודכן.',
      '- הזנת אחוז המע"מ החדש למכירות ולרכש (למשל 18%).',
      '- עדכון שורות נוספות כמו מע"מ תשומות ותשומות לנכסים.',
      '- שיעור המע"מ נקבע לפי תאריך האסמכתא של החשבונית.',
      '',
      'חשוב: יש לבצע את העדכון בכל אחת מהחברות הפעילות במערכת.',
    ].join('\n'),
  },
  { id: 'QdenrRoE3oo', title: 'הכירו את ה-Helpbook של פריוריטי – העזרה שאתם צריכים, בדיוק בזמן ובמקום', playlist: HE_HOWTO, duration: '2:46' },
  { id: 'uy2GKkwWhfQ', title: 'וובינר ניהול רב-חברתי במערכת פריוריטי – כלים, דוגמאות והדגמות מערכת', playlist: HE_HOWTO, duration: '45:29' },
  { id: 'nWx1B5A2QFE', title: 'ניהול השכרות במערכת Priority – הוובינר המלא', playlist: HE_HOWTO, duration: '37:21' },
]

// ---------------------------------------------------------------- parsing

function tagText(xml: string, tag: string): string | null {
  const m = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(xml)
  return m ? decodeEntities(m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '')).trim() : null
}

/** YouTube's channel/playlist Atom feed (`/feeds/videos.xml`) → videos, newest first as in the feed. */
export function parseYouTubeFeed(xml: string): YouTubeVideo[] {
  const out: YouTubeVideo[] = []
  for (const m of xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)) {
    const e = m[1]
    const id = tagText(e, 'yt:videoId')
    const title = tagText(e, 'title')
    if (!id || !title) continue
    out.push({
      id,
      title,
      playlist: 'channel feed',
      publishedAt: tagText(e, 'published') ?? undefined,
      description: tagText(e, 'media:description') || undefined,
    })
  }
  return out
}

/** "0:00 Intro" / "1:02:03 - Setup" lines of a description, when there are at least two starting at 0:00. */
export function parseChapters(description: string): YouTubeChapter[] {
  const chapters: YouTubeChapter[] = []
  for (const line of description.split('\n')) {
    const m = /^\s*(?:[-•*]\s*)?\(?((?:\d{1,2}:)?\d{1,2}:\d{2})\)?\s*[-–—:|]?\s*(.+?)\s*$/.exec(line)
    if (m) chapters.push({ start: m[1], title: m[2] })
  }
  return chapters.length >= 2 && /^0{1,2}:00$/.test(chapters[0].start) ? chapters : []
}

/** Drops hashtag lines, tracking links and calls to action that say nothing about the steps. */
function cleanDescription(d: string): string {
  return d
    .split('\n')
    .filter((l) => !/^\s*(#\S+\s*)+$/.test(l))
    .map((l) => l.replace(/https?:\/\/(hubs\.ly|bit\.ly|lnkd\.in)\/\S+/g, '').trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function watchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`
}

export function videoToKnowledge(v: YouTubeVideo): KnowledgeInput {
  const he = /[א-ת]/.test(v.title)
  const description = v.description ? cleanDescription(v.description) : ''
  const chapters = description ? parseChapters(description) : []
  const intro = he
    ? `סרטון הדרכה רשמי של Priority Software ביוטיוב${v.duration ? ` (${v.duration} דקות)` : ''}, מתוך רשימת ההשמעה "${v.playlist}". הסרטון מראה את השלבים על המסך; פתחו את הקישור כדי לצפות.`
    : `Official Priority Software video on YouTube${v.duration ? ` (${v.duration})` : ''}, from the playlist "${v.playlist}". It shows the steps on screen; open the link to watch.`
  const parts = [`# ${v.title}`, '', intro]
  if (description) parts.push('', description)
  if (chapters.length > 0 && !description.includes(chapters[0].title)) {
    parts.push('', he ? '## פרקים' : '## Chapters', '', ...chapters.map((c) => `- ${c.start} ${c.title}`))
  }
  parts.push('', imageMarker(he ? 'תמונה מתוך הסרטון' : 'Video thumbnail', `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`))
  parts.push('', `${he ? 'צפייה' : 'Watch'}: ${watchUrl(v.id)}`)
  const body = parts.join('\n')
  const published = v.publishedAt && !Number.isNaN(Date.parse(v.publishedAt)) ? new Date(v.publishedAt).toISOString() : null
  return {
    sourceKey: YOUTUBE_SOURCE_KEY,
    externalId: `youtube:${v.id}`,
    sourceUrl: watchUrl(v.id),
    title: v.title,
    language: he ? 'he' : detectLanguage(body),
    docType: 'vendor_doc',
    trustTier: 'official',
    priorityVersions: [...new Set([...`${v.title}\n${description}`.matchAll(/(?:גרסה|version)\s*(\d{2}\.\d)/gi)].map((m) => m[1]))],
    interface: 'any',
    category: 'video',
    publishedAt: published,
    updatedAt: published,
    body,
  }
}

/** The list plus the feed (when allowed): feed entries add new videos and fill in descriptions/dates. */
export function mergeVideos(list: YouTubeVideo[], feed: YouTubeVideo[]): YouTubeVideo[] {
  const byId = new Map(list.map((v) => [v.id, { ...v }]))
  for (const f of feed) {
    const known = byId.get(f.id)
    byId.set(f.id, known ? { ...known, description: known.description ?? f.description, publishedAt: known.publishedAt ?? f.publishedAt } : f)
  }
  return [...byId.values()]
}

// ---------------------------------------------------------------- sync

export type YouTubeCursor = { feed: 'allowed' | 'disallowed'; videos: number }

export type YouTubeDeps = {
  upsert: UpsertFn
  repo: SourceRepo<YouTubeCursor>
  fetch?: typeof fetch
  runner?: StepRunner
  sleep?: (ms: number) => Promise<void>
  videos?: YouTubeVideo[]
}

/** Reads robots.txt (and the feed only when robots.txt allows it), then upserts one item per video. */
export async function syncYouTube(deps: YouTubeDeps): Promise<SyncResult> {
  const runner = deps.runner ?? inlineRunner
  const startedAt = await runner.run('start', async () => new Date().toISOString())
  const result: SyncResult = { added: 0, updated: 0, skipped: 0, remaining: 0 }
  try {
    const feed = await runner.run('feed', async () => {
      const polite = createPoliteFetcher({ fetch: deps.fetch, minIntervalMs: 3000, maxRequests: 2, allowedHosts: [new URL(YOUTUBE_FEED_URL).host], sleep: deps.sleep })
      if (!(await polite.allowed(YOUTUBE_FEED_URL))) return { allowed: false, videos: [] as YouTubeVideo[] }
      const res = await polite.get(YOUTUBE_FEED_URL).catch((e) => {
        if (e instanceof BudgetExceededError) return null
        throw e
      })
      return { allowed: true, videos: res?.ok ? parseYouTubeFeed(await readText(res, MAX_HTML_BYTES, YOUTUBE_FEED_URL)) : [] }
    })
    const videos = mergeVideos(deps.videos ?? YOUTUBE_VIDEOS, feed.videos)
    const known = await runner.run('known', async () => [...(await deps.repo.knownExternalIds())])
    for (const v of videos) {
      const doc = videoToKnowledge(v)
      const r = await runner.run(stepId('video', v.id), () => deps.upsert(doc))
      if (!r.changed) result.skipped++
      else if (known.includes(doc.externalId)) result.updated++
      else result.added++
    }
    await runner.run('cursor', () => deps.repo.setCursor({ feed: feed.allowed ? 'allowed' : 'disallowed', videos: videos.length }))
    await runner.run('record', () => deps.repo.recordRun({ startedAt, finishedAt: new Date().toISOString(), added: result.added, updated: result.updated, error: null }))
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await runner.run('record-error', () =>
      deps.repo.recordRun({ startedAt, finishedAt: new Date().toISOString(), added: result.added, updated: result.updated, error: message }),
    )
    throw err
  }
}

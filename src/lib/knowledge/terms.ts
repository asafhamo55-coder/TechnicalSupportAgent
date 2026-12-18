/**
 * Word-level normalisation shared by the query builder, the passage picker and the keyword index.
 *
 * `extraTerms` MUST stay in step with `public.kb_extra_terms` (supabase/migrations/0003_keyword_terms.sql):
 * the database indexes a chunk's words plus these extra forms, and the query sends a word plus the same
 * extra forms, so a prefixed Hebrew word ("בחשבוניות") and its bare form ("חשבוניות") meet in the middle.
 */

/** Hebrew one-letter prefixes: ו ב ל ה ש מ כ (and, in, to, the, that, from, as). */
const HE_PREFIX = /^[ובלהשמכ]+$/
const HE_WORD = /^[א-ת]+$/
const MAX_PREFIX = 3
const MIN_STEM = 3

/**
 * דו"ח, צה"ל, מע"מ: a quote (gershayim) before the last letter of a Hebrew word is part of the word.
 * Only before the last letter: in ו"עיצוב מערכת" the quote opens a quotation after the prefix ו.
 */
const HE_ACRONYM = /([א-ת])["״]([א-ת])(?![א-ת])/g
/** צ'ק, ג׳ירה: a geresh inside a Hebrew word. */
const HE_GERESH = /([א-ת])['׳]([א-ת])/g
/** Hebrew niqqud and cantillation marks: not part of the word for matching. */
const HE_MARKS = /[֑-ׇ]/g

export function joinHebrewAbbreviations(text: string): string {
  return text.replace(HE_MARKS, '').replace(HE_ACRONYM, '$1$2').replace(HE_GERESH, '$1$2')
}

/**
 * Extra index/query forms of one lower-cased word: Hebrew prefix-stripped forms (up to three prefix
 * letters, at least three letters left) and the English singular of a plain "-s" plural.
 * The word itself is not included.
 */
export function extraTerms(word: string): string[] {
  const out: string[] = []
  if (HE_WORD.test(word)) {
    for (let k = 1; k <= MAX_PREFIX && word.length - k >= MIN_STEM; k++) {
      if (HE_PREFIX.test(word.slice(0, k))) out.push(word.slice(k))
    }
  } else if (/^[a-z]{4,}s$/.test(word) && !/(ss|us|is)$/.test(word)) {
    out.push(word.slice(0, -1))
  }
  return out
}

/** A word and its extra forms. */
export function wordForms(word: string): string[] {
  return [word, ...extraTerms(word)]
}

/**
 * Words roughly as Postgres' parser sees them: letters/digits, keeping dotted versions/codes ("5.7.3")
 * and hyphenated compounds ("ora-28000") together. Lower-cased; Hebrew abbreviations joined.
 */
export function words(text: string): string[] {
  return (
    joinHebrewAbbreviations(text)
      // "ל-25.1", "כ-Running": a Hebrew prefix glued to a number or a foreign word by a hyphen.
      .replace(/(^|[^\p{L}\p{N}])[ובלהשמכ]{1,3}-(?=[\p{N}a-zA-Z])/gu, '$1')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+(?:[.\-][\p{L}\p{N}]+)*/gu) ?? []
  )
}

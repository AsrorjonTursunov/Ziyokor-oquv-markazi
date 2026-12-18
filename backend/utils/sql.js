/** Escapes LIKE wildcards so user input is matched literally. Use with ESCAPE '\'. */
export function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

/** Builds a "contains" LIKE pattern from user input. */
export const containsPattern = (value) => `%${escapeLike(value)}%`

/**
 * Named parameters for a name-or-phone search. Phone numbers are matched on digits
 * only, so "90 123" finds "+998901234567"; fewer than 3 digits never match a phone.
 */
export function searchParams(term = '') {
  const q = term.trim()
  const digits = q.replace(/\D/g, '')
  return {
    q,
    like: containsPattern(q),
    digits: digits.length >= 3 ? digits : '',
    digitsLike: containsPattern(digits),
  }
}

/** SQL condition: `column` (a phone) contains the searched digits. Needs searchParams(). */
export const phoneMatches = (column) => `(@digits <> '' AND replace(COALESCE(${column}, ''), '+', '') LIKE @digitsLike)`

/** 1/0 for SQLite boolean columns. */
export const bool = (value) => (value ? 1 : 0)

/** Parses a json_group_array() column, dropping the null row SQLite adds for no matches. */
export const jsonList = (value) => (value ? JSON.parse(value).filter((item) => item && item.id !== null) : [])

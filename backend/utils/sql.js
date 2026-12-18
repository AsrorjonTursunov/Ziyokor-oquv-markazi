/** Escapes LIKE wildcards so user input is matched literally. Use with ESCAPE '\'. */
export function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

/** Builds a "contains" LIKE pattern from user input. */
export const containsPattern = (value) => `%${escapeLike(value)}%`

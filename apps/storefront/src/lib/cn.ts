/** Join class names, dropping falsey entries. Keeps components readable. */
export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}

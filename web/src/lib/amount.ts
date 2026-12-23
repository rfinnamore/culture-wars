/** A typed Token amount, or null unless it is a plain whole number above zero. Never repairs what was typed. */
export function parseTokens(text: string): number | null {
  const clean = text.trim()
  if (!/^[0-9]+$/.test(clean)) return null
  const value = Number(clean)
  return Number.isSafeInteger(value) && value > 0 ? value : null
}

const tokenFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
})

export function formatTokens(value: number): string {
  return tokenFormatter.format(value)
}

export function ownerLabel(
  asset: { owner_id: string | null; owner: { username: string } | null },
  isMine: boolean,
): string {
  if (isMine) return 'You'
  if (asset.owner_id === null) return 'Unowned'
  return asset.owner?.username ?? 'Unknown owner'
}

export function timeAgo(dateString: string, now = Date.now()): string {
  const timestamp = Date.parse(dateString)
  if (Number.isNaN(timestamp)) return 'just now'

  const elapsedSeconds = Math.max(0, Math.floor((now - timestamp) / 1000))
  if (elapsedSeconds < 10) return 'just now'
  if (elapsedSeconds < 60) return `${elapsedSeconds}s ago`

  const minutes = Math.floor(elapsedSeconds / 60)
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export type ErrorCode =
  | 'price_changed'
  | 'insufficient_tokens'
  | 'already_owner'
  | 'asset_unavailable'
  | 'not_signed_in'
  | 'not_admin'
  | 'unknown'

const errorMessages: Record<ErrorCode, string> = {
  price_changed: 'Price changed while you were looking.',
  insufficient_tokens: 'Not enough Tokens.',
  already_owner: 'You already own this.',
  asset_unavailable: 'That is no longer available.',
  not_signed_in: 'Your session expired. Sign in again.',
  not_admin: 'Only admins can do that.',
  unknown: 'Something went wrong. Try again.',
}

export function friendlyError(code: ErrorCode): string {
  return errorMessages[code]
}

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
  | 'already_in_clan'
  | 'not_in_clan'
  | 'clan_full'
  | 'clan_missing'
  | 'clan_taken'
  | 'clan_wait'
  | 'bad_clan_tag'
  | 'bad_clan_name'
  | 'leader_cannot_leave'
  | 'not_leader'
  | 'not_officer'
  | 'not_a_member'
  | 'treasury_short'
  | 'bad_amount'
  | 'not_fortified'
  | 'fortified'
  | 'not_your_hub'
  | 'max_layers'
  | 'breached'
  | 'own_clan'
  | 'not_adjacent'
  | 'already_besieging'
  | 'no_siege'
  | 'siege_wait'
  | 'unknown'

const errorMessages: Record<ErrorCode, string> = {
  price_changed: 'Price changed while you were looking.',
  insufficient_tokens: 'Not enough Tokens.',
  already_owner: 'You already own this.',
  asset_unavailable: 'That is no longer available.',
  not_signed_in: 'Your session expired. Sign in again.',
  not_admin: 'Only admins can do that.',
  already_in_clan: 'You are already in a clan.',
  not_in_clan: 'You are not in a clan.',
  clan_full: 'That clan is full.',
  clan_missing: 'That clan no longer exists.',
  clan_taken: 'That tag or name is taken.',
  clan_wait: 'You left a clan recently. You have to wait before joining or starting another.',
  bad_clan_tag: 'Tags are 2 to 4 letters or numbers.',
  bad_clan_name: 'Names are 2 to 32 characters.',
  leader_cannot_leave: 'Leaders cannot leave. Hand over the clan or disband it.',
  not_leader: 'Only the leader can do that.',
  not_officer: 'Only the leader and officers can do that.',
  not_a_member: 'That player is not in your clan.',
  treasury_short: 'The treasury does not have that much.',
  bad_amount: 'Enter a whole number of Tokens above zero.',
  not_fortified: 'That hub has no layers left. Anyone can buy it.',
  fortified: 'That hub is fortified. It has to be besieged first.',
  not_your_hub: 'Only the owner and their clan can fortify this hub.',
  max_layers: 'That hub is fully fortified.',
  breached: 'This hub was just breached and cannot be fortified yet.',
  own_clan: 'Your own clan holds that hub.',
  not_adjacent: 'Your clan needs a hub next to that one.',
  already_besieging: 'Your clan is already besieging that hub.',
  no_siege: 'Your clan has no siege running there.',
  siege_wait: 'Too soon. Wait for the next strike.',
  unknown: 'Something went wrong. Try again.',
}

export function friendlyError(code: ErrorCode): string {
  return errorMessages[code]
}

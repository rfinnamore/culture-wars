import { supabase } from './supabase'
import type { ErrorCode } from './format'

export interface Hub {
  id: string
  kind: string
  name: string
  rarity: string
  base_price: number
  rent_per_day: number
  rent_from: string | null
  country_code: string | null
  lat: number | null
  lon: number | null
  owner_id: string | null
  current_price: number
  owner: { username: string } | null
  biome: string | null
  /** Price of adding or stripping one layer right now. */
  layer_cost: number
  /** While in the future, nobody can fortify this hub. */
  breached_until: string | null
  /** May include expired ones; count with activeLayers(). */
  layers: { expires_at: string }[]
}

export interface Sale {
  id: string
  asset_id: string
  buyer_id: string
  seller_id: string | null
  price: number
  created_at: string
  buyer: { username: string } | null
  seller: { username: string } | null
  asset: { name: string } | null
}

export interface Market {
  id: string
  name: string
  pool: number
  last_payout_on: string | null
}

export interface Card {
  id: string
  kind: string
  name: string
  rarity: 'common' | 'rare' | 'epic' | 'crown'
  base_price: number
  current_price: number
  market_id: string
  owner_id: string | null
  owner: { username: string } | null
  genome: unknown
}

export interface CardSale {
  id: string
  price: number
  created_at: string
  buyer: { username: string } | null
  seller: { username: string } | null
}

export class GameError extends Error {
  readonly code: ErrorCode

  constructor(code: ErrorCode) {
    super(code)
    this.name = 'GameError'
    this.code = code
  }
}

interface PostgrestErrorLike {
  message: string
  details?: string | null
}

const knownCodes: ErrorCode[] = [
  'price_changed',
  'insufficient_tokens',
  'already_owner',
  'asset_unavailable',
  'not_signed_in',
  'not_admin',
  'already_in_clan',
  'not_in_clan',
  'clan_full',
  'clan_missing',
  'clan_taken',
  'clan_wait',
  'bad_clan_tag',
  'bad_clan_name',
  'leader_cannot_leave',
  'not_leader',
  'not_officer',
  'not_a_member',
  'treasury_short',
  'bad_amount',
  'not_fortified',
  'fortified',
  'not_your_hub',
  'max_layers',
  'breached',
  'own_clan',
  'not_adjacent',
  'already_besieging',
  'no_siege',
  'siege_wait',
]

function gameError(error: PostgrestErrorLike): GameError {
  const code = knownCodes.find((candidate) => error.message.includes(candidate)) ?? 'unknown'
  if (code === 'unknown') console.error(error)
  return new GameError(code)
}

function throwIfError(error: PostgrestErrorLike | null): void {
  if (error) throw gameError(error)
}

export async function fetchHubs(): Promise<Hub[]> {
  const { data, error } = await supabase
    .from('assets')
    .select('id, kind, name, rarity, base_price, rent_per_day, rent_from, country_code, lat, lon, owner_id, current_price, biome, layer_cost, breached_until, owner:profiles(username), layers:hub_layers(expires_at)')
    .eq('kind', 'hub')
    .is('retired_at', null)
    .order('current_price', { ascending: false })

  throwIfError(error)
  return (data ?? []) as unknown as Hub[]
}

export interface HubEdge {
  a_hub_id: string
  b_hub_id: string
}

/** Which hubs touch. Never changes during a season, so load it once. */
export async function fetchHubEdges(): Promise<HubEdge[]> {
  const { data, error } = await supabase.from('hub_edges').select('a_hub_id, b_hub_id')
  throwIfError(error)
  return (data ?? []) as HubEdge[]
}

export async function fetchBalance(): Promise<number> {
  const { data, error } = await supabase.from('wallets').select('balance').maybeSingle()
  throwIfError(error)
  if (!data) {
    console.error('wallet missing for signed-in player')
    throw new GameError('unknown')
  }
  return data.balance
}

export async function fetchIsAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('is_admin').eq('id', userId).maybeSingle()
  throwIfError(error)
  return data?.is_admin === true
}

export async function fetchSales(): Promise<Sale[]> {
  const { data, error } = await supabase
    .from('asset_sales')
    .select('id, asset_id, buyer_id, seller_id, price, created_at, buyer:profiles!buyer_id(username), seller:profiles!seller_id(username), asset:assets(name)')
    .order('created_at', { ascending: false })
    .limit(30)

  throwIfError(error)
  return (data ?? []) as unknown as Sale[]
}

/** The 20 latest sales where the player was the seller. */
export async function fetchLosses(userId: string): Promise<Sale[]> {
  const { data, error } = await supabase
    .from('asset_sales')
    .select('id, asset_id, buyer_id, seller_id, price, created_at, buyer:profiles!buyer_id(username), seller:profiles!seller_id(username), asset:assets(name)')
    .eq('seller_id', userId)
    .order('created_at', { ascending: false })
    .limit(20)

  throwIfError(error)
  return (data ?? []) as unknown as Sale[]
}

export async function fetchMarkets(): Promise<Market[]> {
  const { data, error } = await supabase
    .from('markets')
    .select('id, name, pool, last_payout_on')
    .order('name')

  throwIfError(error)
  return (data ?? []) as Market[]
}

export async function fetchCards(): Promise<Card[]> {
  const { data, error } = await supabase
    .from('assets')
    .select('id, kind, name, rarity, base_price, current_price, market_id, owner_id, genome, owner:profiles(username)')
    .eq('kind', 'card')
    .is('retired_at', null)
    .order('current_price', { ascending: false })

  throwIfError(error)
  return (data ?? []) as unknown as Card[]
}

export async function fetchCardHistory(assetId: string): Promise<CardSale[]> {
  const { data, error } = await supabase
    .from('asset_sales')
    .select('id, price, created_at, buyer:profiles!buyer_id(username), seller:profiles!seller_id(username)')
    .eq('asset_id', assetId)
    .order('created_at', { ascending: false })
    .limit(30)

  throwIfError(error)
  return (data ?? []) as unknown as CardSale[]
}

export async function buyout(assetId: string, maxPrice: number): Promise<number> {
  const { data, error } = await supabase.rpc('buyout', {
    p_asset_id: assetId,
    p_max_price: maxPrice,
  })
  throwIfError(error)
  return data as number
}

export async function claimRent(): Promise<number> {
  const { data, error } = await supabase.rpc('claim_rent')
  throwIfError(error)
  return data as number
}

/** Admin only; the database checks. Removes the asset and refunds its owner. */
export async function adminRetire(assetId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_retire', { p_asset_id: assetId })
  throwIfError(error)
}

export type ClanRole = 'leader' | 'officer' | 'member'

export interface ClanMember {
  user_id: string
  role: ClanRole
  joined_at: string
  profile: { username: string } | null
}

export interface Clan {
  id: string
  tag: string
  name: string
  treasury: number
  members: ClanMember[]
}

export interface GameEvent {
  id: string
  kind: string
  amount: number | null
  created_at: string
  user_id: string | null
  clan_id: string | null
  asset_id: string | null
  user: { username: string } | null
  clan: { tag: string; name: string } | null
  asset: { name: string } | null
}

/** Tunable rules, loaded once so the UI never hard-codes a number the database decides. */
export interface GameConfig {
  fee_bps: number
  pool_bps: number
  bump_bps: number
  decay_bps_per_day: number
  /** Rent stops building up after this long without collecting. */
  rent_cap_hours: number
  clan_cost: number
  clan_max_members: number
  clan_wait_hours: number
  stronghold_min_hubs: number
  stronghold_bonus_bps: number
  max_layers: number
  layer_hours: number
  siege_cost: number
  siege_hours: number
  strip_minutes: number
  breach_minutes: number
}

export async function fetchConfig(): Promise<GameConfig> {
  const { data, error } = await supabase
    .from('economy_config')
    .select('fee_bps, pool_bps, bump_bps, decay_bps_per_day, rent_cap_hours, clan_cost, clan_max_members, clan_wait_hours, stronghold_min_hubs, stronghold_bonus_bps, max_layers, layer_hours, siege_cost, siege_hours, strip_minutes, breach_minutes')
    .single()
  throwIfError(error)
  return data as GameConfig
}

export async function fetchClans(): Promise<Clan[]> {
  const { data, error } = await supabase
    .from('clans')
    .select('id, tag, name, treasury, members:clan_members(user_id, role, joined_at, profile:profiles(username))')
    .is('disbanded_at', null)
    .order('name')
  throwIfError(error)
  return (data ?? []) as unknown as Clan[]
}

export async function fetchEvents(): Promise<GameEvent[]> {
  const { data, error } = await supabase
    .from('events')
    .select('id, kind, amount, created_at, asset_id, user_id, clan_id, user:profiles(username), clan:clans(tag, name), asset:assets(name)')
    .order('id', { ascending: false })
    .limit(30)
  throwIfError(error)
  return (data ?? []) as unknown as GameEvent[]
}

async function act(name: string, args?: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.rpc(name, args)
  throwIfError(error)
}

export const createClan = (tag: string, name: string) => act('create_clan', { p_tag: tag, p_name: name })
export const joinClan = (clanId: string) => act('join_clan', { p_clan_id: clanId })
export const leaveClan = () => act('leave_clan')
export const disbandClan = () => act('disband_clan')
export const setClanRole = (userId: string, role: ClanRole) => act('set_clan_role', { p_user_id: userId, p_role: role })
export const kickMember = (userId: string) => act('kick_member', { p_user_id: userId })
export const donateClan = (amount: number) => act('donate_clan', { p_amount: amount })
export const withdrawClan = (amount: number) => act('withdraw_clan', { p_amount: amount })

export interface Siege {
  id: string
  asset_id: string
  clan_id: string
  ends_at: string
  next_strip_at: string
}

/** Sieges still running. */
export async function fetchSieges(): Promise<Siege[]> {
  const { data, error } = await supabase
    .from('sieges')
    .select('id, asset_id, clan_id, ends_at, next_strip_at, clan:clans!inner(disbanded_at)')
    .is('ended_at', null)
    .is('clan.disbanded_at', null)
    .gt('ends_at', new Date().toISOString())
    .order('id')
  throwIfError(error)
  return (data ?? []) as unknown as Siege[]
}

export interface StrongholdHub {
  asset_id: string
  clan_id: string
  /** Same value for every hub in one connected group. */
  block: string
}

export async function fetchStrongholds(): Promise<StrongholdHub[]> {
  const { data, error } = await supabase.from('stronghold_hubs').select('asset_id, clan_id, block')
  throwIfError(error)
  return (data ?? []) as StrongholdHub[]
}

export const fortify = (hubId: string, maxCost: number) => act('fortify', { p_asset_id: hubId, p_max_cost: maxCost })
export const startSiege = (hubId: string) => act('start_siege', { p_asset_id: hubId })
export const stripLayer = (hubId: string, maxCost: number) => act('strip_layer', { p_asset_id: hubId, p_max_cost: maxCost })

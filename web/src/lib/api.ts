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
}

export interface Sale {
  id: string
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
    .select('id, kind, name, rarity, base_price, rent_per_day, rent_from, country_code, lat, lon, owner_id, current_price, owner:profiles(username)')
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
    .select('id, price, created_at, buyer:profiles!buyer_id(username), seller:profiles!seller_id(username), asset:assets(name)')
    .order('created_at', { ascending: false })
    .limit(30)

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
    .select('id, kind, name, rarity, base_price, current_price, market_id, owner_id, owner:profiles(username)')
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

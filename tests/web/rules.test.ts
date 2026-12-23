import { test } from 'node:test'
import assert from 'node:assert/strict'
import { concernsMe, unreadCount } from '../../web/src/lib/activity.ts'
import { parseTokens } from '../../web/src/lib/amount.ts'

test('a typed amount is used exactly or refused, never repaired', () => {
  for (const [text, value] of [['25', 25], [' 7 ', 7], ['007', 7]] as const) assert.equal(parseTokens(text), value, text)
  for (const text of ['', '0', '1.50', '1,000', '-25', '+5', '1e3', '0x10', '5 0', '٣', '9007199254740993']) assert.equal(parseTokens(text), null, text)
})

const event = (kind: string, over = {}) => ({ id: '1', kind, amount: null, created_at: '2027-01-02T00:00:00Z', user_id: 'other', clan_id: null, asset_id: null, user: null, clan: null, asset: null, ...over })
const clan = { id: '5', tag: 'OWL', name: 'Owls', treasury: 0, members: [] }
const base = { me: 'me', seenAt: Date.parse('2027-01-01T00:00:00Z'), losses: [], events: [], hubs: [], myClan: null, clanOf: new Map() }

test('the bell counts what happened to me or my clan, not what I did', () => {
  const mine = { ...base, myClan: clan }
  assert.equal(concernsMe(event('clan_donated', { user_id: 'me', clan_id: '5' }), mine), false)
  assert.equal(concernsMe(event('clan_joined', { clan_id: '5' }), mine), true)
  assert.equal(concernsMe(event('clan_joined', { clan_id: '6' }), mine), false)
  assert.equal(concernsMe(event('clan_promoted', { user_id: 'me', clan_id: '5' }), mine), true)
  assert.equal(concernsMe(event('clan_kicked', { user_id: 'me', clan_id: '5' }), base), true, 'already out of the clan')
  assert.equal(concernsMe(event('something_new', { clan_id: '5' }), mine), false)
  const events = [event('clan_joined', { clan_id: '5' }), event('clan_joined', { clan_id: '5', created_at: '2026-12-01T00:00:00Z' }), event('something_new', { clan_id: '5' })]
  assert.equal(unreadCount({ ...mine, events }), 1)
})

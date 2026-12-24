import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { GameContext } from './game'
import type { Game, Sheet, View } from './game'
import {
  adminRetire,
  buyout,
  claimRent,
  fetchBalance,
  fetchCards,
  fetchClans,
  fetchConfig,
  fetchEvents,
  fetchHubEdges,
  fetchHubs,
  fetchIsAdmin,
  fetchLosses,
  fetchMarkets,
  fetchSales,
  fetchSieges,
  fetchStrongholds,
  GameError,
} from './lib/api'
import type { Card, Clan, ClanRole, GameConfig, GameEvent, Hub, HubEdge, Market, Sale, Siege, StrongholdHub } from './lib/api'
import { namesOf } from './lib/creatures'
import { formatTokens, friendlyError } from './lib/format'
import { supabase } from './lib/supabase'
import { clansByPlayer } from './lib/war'
import { Header } from './ui/Header'
import { Loading } from './ui/Loading'
import { SheetFrame } from './ui/SheetFrame'
import { Tabs } from './ui/Tabs'
import { Toasts } from './ui/Toasts'
import type { Toast } from './ui/Toasts'
import { MapScreen } from './screens/MapScreen'
import { ExchangeScreen } from './screens/ExchangeScreen'
import { VaultScreen } from './screens/VaultScreen'
import { ClanScreen } from './screens/ClanScreen'
import { RanksScreen } from './screens/RanksScreen'
import { CreatureSheet } from './screens/CreatureSheet'
import { WonSheet } from './screens/WonSheet'
import { HubSheet } from './screens/HubSheet'
import { MemberSheet } from './screens/MemberSheet'
import { ActivitySheet } from './screens/ActivitySheet'
import { SettingsSheet } from './screens/SettingsSheet'
import { HelpSheet } from './screens/HelpSheet'
import { AdminSheet } from './screens/AdminSheet'

interface ArmedBuy {
  kind: string
  assetId: string
  price: number
}

const OFFLINE = 'Could not reach the server. Retrying.'
const SEEN_PREFIX = 'culture-wars:seen:'
const SLOW_REFRESH_MS = 20000

function displayName(session: Session): string {
  const metadata = session.user.user_metadata as Record<string, unknown>
  for (const key of ['username', 'full_name', 'name']) {
    const value = metadata[key]
    if (typeof value === 'string' && value.length > 0) return value
  }
  return 'Player'
}

function renderSheet(sheet: Sheet) {
  switch (sheet.name) {
    case 'creature':
      return <CreatureSheet id={sheet.id} />
    case 'hub':
      return <HubSheet id={sheet.id} />
    case 'won':
      return <WonSheet id={sheet.id} from={sheet.from} paid={sheet.paid} />
    case 'member':
      return <MemberSheet userId={sheet.userId} />
    case 'activity':
      return <ActivitySheet />
    case 'settings':
      return <SettingsSheet />
    case 'help':
      return <HelpSheet />
    case 'admin':
      return <AdminSheet />
  }
}

export interface ShellProps {
  session: Session
  motion: boolean
  setMotion: (on: boolean) => void
  plainText: boolean
  setPlainText: (on: boolean) => void
}

export function Shell({ session, motion, setMotion, plainText, setPlainText }: ShellProps) {
  const [hubs, setHubs] = useState<Hub[]>([])
  const [edges, setEdges] = useState<HubEdge[] | null>(null)
  const [cards, setCards] = useState<Card[]>([])
  const [markets, setMarkets] = useState<Market[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [losses, setLosses] = useState<Sale[]>([])
  const [clans, setClans] = useState<Clan[] | null>(null)
  const [sieges, setSieges] = useState<Siege[]>([])
  const [strongholds, setStrongholds] = useState<StrongholdHub[]>([])
  const [events, setEvents] = useState<GameEvent[]>([])
  const [config, setConfig] = useState<GameConfig | null>(null)
  const [balance, setBalance] = useState<number | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [online, setOnline] = useState(true)
  const [now, setNow] = useState(() => Date.now())
  const [view, setView] = useState<View>('map')
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [armed, setArmed] = useState<ArmedBuy | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const [seenAt, setSeenAt] = useState(0)
  const [hubsLoaded, setHubsLoaded] = useState(false)
  const [cardsLoaded, setCardsLoaded] = useState(false)
  const [clansLoaded, setClansLoaded] = useState(false)
  const alive = useRef(true)
  const toastId = useRef(0)
  const refreshGen = useRef(0)
  const inFlight = useRef<number | null>(null)
  const failing = useRef(false)
  const edgesRef = useRef<HubEdge[] | null>(null)
  const configRef = useRef<GameConfig | null>(null)
  const busyRef = useRef<string | null>(null)
  const userId = session.user.id
  const clanOf = useMemo(() => clansByPlayer(clans), [clans])
  const myClan = useMemo(
    () => clans?.find((clan) => clan.members.some((member) => member.user_id === userId)) ?? null,
    [clans, userId],
  )
  const myRole: ClanRole | null = useMemo(
    () => myClan?.members.find((member) => member.user_id === userId)?.role ?? null,
    [myClan, userId],
  )

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const notify = useCallback((text: string, kind: Toast['kind']) => {
    toastId.current += 1
    setToast({ id: toastId.current, text, kind })
  }, [])

  const dismissToast = useCallback(() => setToast(null), [])

  useEffect(() => {
    let value = 0
    try {
      const raw = window.localStorage.getItem(`${SEEN_PREFIX}${userId}`)
      const parsed = raw ? Number(raw) : 0
      if (Number.isFinite(parsed) && parsed > 0) value = parsed
    } catch {
      value = 0
    }
    setSeenAt(value)
  }, [userId])

  useEffect(() => {
    let active = true
    void fetchIsAdmin(userId)
      .then((nextIsAdmin) => {
        if (active) setIsAdmin(nextIsAdmin)
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error(error)
        setIsAdmin(false)
      })
    return () => {
      active = false
    }
  }, [userId])

  // Each query lands on its own, so one failing or slow query never holds back the others.
  const refresh = useCallback(async (force = false) => {
    if (!alive.current) return
    const started = Date.now()
    if (!force && inFlight.current !== null && started - inFlight.current <= SLOW_REFRESH_MS) return
    const gen = ++refreshGen.current
    inFlight.current = started
    const load = async <T,>(query: Promise<T>, apply: (value: T) => void) => {
      const value = await query
      if (!alive.current) return
      // Skip if a newer refresh or an account change superseded this one.
      if (gen === refreshGen.current) apply(value)
    }
    // Keep an armed Confirm only while its price is still the one on screen.
    const checkArmed = (kind: string, assets: (Hub | Card)[]) => setArmed((prev) =>
      prev?.kind === kind
      && !assets.some((asset) => String(asset.id) === String(prev.assetId) && asset.current_price === prev.price)
        ? null
        : prev)

    // Edges never change during a season, so fetch them only until the first success.
    const edgeQuery = edgesRef.current === null ? fetchHubEdges() : null
    const configQuery = configRef.current === null ? fetchConfig() : null
    const lossQuery = userId ? fetchLosses(userId) : null
    try {
      const results = await Promise.allSettled([
        load(fetchHubs(), (next) => { setHubs(next); setHubsLoaded(true); checkArmed('hub', next) }),
        load(fetchCards(), (next) => { setCards(next); setCardsLoaded(true); checkArmed('card', next) }),
        load(fetchMarkets(), setMarkets),
        load(fetchBalance(), setBalance),
        load(fetchSales(), setSales),
        ...(lossQuery ? [load(lossQuery, setLosses)] : []),
        load(fetchClans(), (next) => { setClans(next); setClansLoaded(true) }),
        load(fetchSieges(), setSieges),
        load(fetchStrongholds(), setStrongholds),
        load(fetchEvents(), setEvents),
        ...(edgeQuery
          ? [load(edgeQuery, (next) => { edgesRef.current = next; setEdges(next) })]
          : []),
        ...(configQuery
          ? [load(configQuery, (next) => { configRef.current = next; setConfig(next) })]
          : []),
      ])
      if (!alive.current) return
      if (gen !== refreshGen.current) return
      setNow(Date.now())
      const errors = results.flatMap((result) => (result.status === 'rejected' ? [result.reason as unknown] : []))
      for (const error of errors) console.error(error)
      if (errors.length < results.length) {
        setOnline(true)
        if (failing.current) setToast((prev) => (prev?.text === OFFLINE ? null : prev))
        failing.current = false
      } else {
        setOnline(false)
        if (!failing.current) {
          failing.current = true
          notify(OFFLINE, 'error')
        }
      }
    } finally {
      if (gen === refreshGen.current) inFlight.current = null
    }
  }, [notify, userId])

  useEffect(() => {
    void refresh(true)
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, 5000)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [refresh])

  useEffect(() => {
    if (!armed) return
    const timeout = window.setTimeout(() => setArmed(null), 5000)
    return () => window.clearTimeout(timeout)
  }, [armed])

  const hasHubSheet = useMemo(() => sheets.some((sheet) => sheet.name === 'hub'), [sheets])
  useEffect(() => {
    if (!hasHubSheet) return
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [hasHubSheet])

  const showError = useCallback((error: unknown) => {
    if (error instanceof GameError) {
      notify(friendlyError(error.code), 'error')
    } else {
      console.error(error)
      notify(friendlyError('unknown'), 'error')
    }
  }, [notify])

  const runAction = useCallback(async (key: string, action: () => Promise<void>, success: string) => {
    if (busyRef.current !== null) return false
    busyRef.current = key
    setBusy(key)
    try {
      await action()
      if (!alive.current) return false
      notify(success, 'success')
      await refresh(true)
      return true
    } catch (error) {
      if (!alive.current) return false
      showError(error)
      await refresh(true)
      return false
    } finally {
      busyRef.current = null
      if (alive.current) setBusy(null)
    }
  }, [notify, refresh, showError])

  const buy = useCallback((asset: Hub | Card) => {
    void (async () => {
      if (busyRef.current !== null) return
      if (!armed || String(armed.assetId) !== String(asset.id) || armed.price !== asset.current_price) {
        setArmed({ kind: asset.kind, assetId: asset.id, price: asset.current_price })
        return
      }

      const maxPrice = armed.price
      const from = asset.owner?.username ?? (asset.owner_id ? 'Unknown owner' : null)
      setArmed(null)
      busyRef.current = `buy:${String(asset.id)}`
      setBusy(`buy:${String(asset.id)}`)
      try {
        const paid = await buyout(asset.id, maxPrice)
        if (!alive.current) return
        await refresh(true)
        if (!alive.current) return
        if (asset.kind === 'card') {
          setSheets((prev) => {
            const last = prev[prev.length - 1]
            const base = last && last.name === 'creature' && String(last.id) === String(asset.id)
              ? prev.slice(0, -1)
              : prev
            return [...base, { name: 'won', id: asset.id, from, paid }]
          })
        } else {
          notify(`Bought ${asset.name} for ${formatTokens(paid)} Tokens`, 'success')
        }
      } catch (error) {
        if (!alive.current) return
        showError(error)
        if (error instanceof GameError && error.code === 'price_changed') await refresh(true)
      } finally {
        busyRef.current = null
        if (alive.current) setBusy(null)
      }
    })()
  }, [armed, notify, refresh, showError])

  const claim = useCallback(() => {
    void (async () => {
      if (busyRef.current !== null) return
      busyRef.current = 'claim'
      setBusy('claim')
      try {
        const claimed = await claimRent()
        if (!alive.current) return
        notify(claimed > 0 ? `+${formatTokens(claimed)} Tokens rent` : 'Nothing to claim yet', 'success')
        await refresh(true)
      } catch (error) {
        if (!alive.current) return
        showError(error)
      } finally {
        busyRef.current = null
        if (alive.current) setBusy(null)
      }
    })()
  }, [notify, refresh, showError])

  const retire = useCallback((asset: Hub | Card) => {
    void (async () => {
      if (busyRef.current !== null) return
      busyRef.current = `retire:${String(asset.id)}`
      setBusy(`retire:${String(asset.id)}`)
      try {
        await adminRetire(asset.id)
        if (!alive.current) return
        notify(`Retired ${asset.name}`, 'success')
        await refresh(true)
      } catch (error) {
        if (!alive.current) return
        showError(error)
        if (error instanceof GameError && error.code === 'asset_unavailable') await refresh(true)
      } finally {
        busyRef.current = null
        if (alive.current) setBusy(null)
      }
    })()
  }, [notify, refresh, showError])

  const go = useCallback((next: View) => {
    setView(next)
    setSheets([])
    window.scrollTo(0, 0)
  }, [])

  const open = useCallback((sheet: Sheet) => {
    setSheets((prev) => [...prev, sheet])
  }, [])

  const close = useCallback(() => {
    setSheets((prev) => prev.slice(0, -1))
  }, [])

  const markSeen = useCallback(() => {
    const at = Date.now()
    setSeenAt(at)
    if (!userId) return
    try {
      window.localStorage.setItem(`${SEEN_PREFIX}${userId}`, String(at))
    } catch {
      return
    }
  }, [userId])

  const signOut = useCallback(() => {
    void supabase.auth.signOut().then(({ error }) => {
      if (error) showError(error)
    })
  }, [showError])

  const ready = hubsLoaded && cardsLoaded && clansLoaded
  const top = sheets.length > 0 ? sheets[sheets.length - 1] : null
  let sheetTitle = ''
  if (top) {
    switch (top.name) {
      case 'creature':
      case 'won': {
        const card = cards.find((entry) => String(entry.id) === String(top.id))
        sheetTitle = card ? namesOf(card).lead : 'Creature'
        break
      }
      case 'hub':
        sheetTitle = hubs.find((hub) => String(hub.id) === String(top.id))?.name ?? 'Hub'
        break
      case 'member': {
        const member = clans?.flatMap((clan) => clan.members).find((entry) => entry.user_id === top.userId)
        sheetTitle = member?.profile?.username ?? 'Member'
        break
      }
      case 'activity':
        sheetTitle = 'Activity'
        break
      case 'settings':
        sheetTitle = 'Settings'
        break
      case 'help':
        sheetTitle = 'How to play'
        break
      case 'admin':
        sheetTitle = 'Admin'
        break
    }
  }

  const game: Game = {
    me: userId,
    username: displayName(session),
    wallet: balance,
    isAdmin,
    online,
    ready,
    now,
    hubs,
    cards,
    edges: edges ?? [],
    markets,
    clans,
    sieges,
    strongholds,
    sales,
    losses,
    events,
    config,
    clanOf,
    myClan,
    myRole,
    busy,
    armed: armed ? { assetId: armed.assetId, price: armed.price } : null,
    view,
    go,
    open,
    close,
    buy,
    claim,
    act: runAction,
    retire,
    signOut,
    seenAt,
    markSeen,
    motion,
    setMotion,
    plainText,
    setPlainText,
  }

  return (
    <GameContext.Provider value={game}>
      <div id="app">
        <Header />
        <Tabs />
        <main id="main">
          {!online && (
            <div className="note warn offline" role="status">
              {ready ? "You're offline. Showing the last prices we have. Buying is paused." : "Can't reach the server. Trying again."}
            </div>
          )}
          {!ready && <Loading />}
          {ready && view === 'map' && <MapScreen />}
          {ready && view === 'exchange' && <ExchangeScreen />}
          {ready && view === 'vault' && <VaultScreen />}
          {ready && view === 'clan' && <ClanScreen />}
          {ready && view === 'ranks' && <RanksScreen />}
        </main>
        {top && (
          <SheetFrame key={`${sheets.length}:${top.name}`} title={sheetTitle} onClose={close} back={sheets.length > 1}>
            {renderSheet(top)}
          </SheetFrame>
        )}
        <Toasts toast={toast} onDismiss={dismissToast} />
      </div>
    </GameContext.Provider>
  )
}

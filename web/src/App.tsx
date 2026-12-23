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
import { formatTokens, friendlyError } from './lib/format'
import { supabase } from './lib/supabase'
import { clansByPlayer } from './lib/war'
import { Header } from './ui/Header'
import { SheetFrame } from './ui/SheetFrame'
import { Tabs } from './ui/Tabs'
import { Toasts } from './ui/Toasts'
import type { Toast } from './ui/Toasts'
import { TitleScreen } from './screens/TitleScreen'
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

/** Device settings. Storage can be blocked, in which case they last until the page closes. */
function readFlag(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(`culture-wars:${key}`)
    return raw === null ? fallback : raw === '1'
  } catch {
    return fallback
  }
}

function writeFlag(key: string, on: boolean): void {
  try {
    window.localStorage.setItem(`culture-wars:${key}`, on ? '1' : '0')
  } catch {
    // Keep the setting for this visit only.
  }
}

function displayName(session: Session): string {
  const metadata = session.user.user_metadata as Record<string, unknown>
  for (const key of ['username', 'full_name', 'name']) {
    const value = metadata[key]
    if (typeof value === 'string' && value.length > 0) return value
  }
  return 'Player'
}

/** Removes OAuth callback parameters so a retry starts clean. */
function stripAuthParams(): void {
  const url = new URL(window.location.href)
  for (const key of ['code', 'error', 'error_code', 'error_description', 'state']) url.searchParams.delete(key)
  history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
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

function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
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
  const [motion, setMotionState] = useState(() => readFlag('motion', true))
  const [plainText, setPlainTextState] = useState(() => readFlag('plain', false))
  const toastId = useRef(0)
  const refreshGen = useRef(0)
  const failing = useRef(false)
  const edgesRef = useRef<HubEdge[] | null>(null)
  const configRef = useRef<GameConfig | null>(null)
  const busyRef = useRef<string | null>(null)
  const userId = session?.user.id ?? null
  const hasAuthCode = new URLSearchParams(window.location.search).has('code')
  const clanOf = useMemo(() => clansByPlayer(clans), [clans])
  const myClan = useMemo(
    () => clans?.find((clan) => clan.members.some((member) => member.user_id === userId)) ?? null,
    [clans, userId],
  )
  const myRole: ClanRole | null = useMemo(
    () => myClan?.members.find((member) => member.user_id === userId)?.role ?? null,
    [myClan, userId],
  )

  const notify = useCallback((text: string, kind: Toast['kind']) => {
    toastId.current += 1
    setToast({ id: toastId.current, text, kind })
  }, [])

  const dismissToast = useCallback(() => setToast(null), [])

  useEffect(() => {
    let active = true
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      if (!data.session && new URLSearchParams(window.location.search).has('code')) {
        // The code exchange failed (expired link, provider error, closed tab and reopened).
        stripAuthParams()
        notify('Sign in did not finish. Try again.', 'error')
      }
      setSession(data.session)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (nextSession) stripAuthParams()
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [notify])

  // Switching accounts (or signing out) must never show the previous account's data.
  useEffect(() => {
    refreshGen.current += 1
    failing.current = false
    edgesRef.current = null
    configRef.current = null
    busyRef.current = null
    setHubs([])
    setEdges(null)
    setCards([])
    setMarkets([])
    setSales([])
    setLosses([])
    setClans(null)
    setSieges([])
    setStrongholds([])
    setEvents([])
    setConfig(null)
    setBalance(null)
    setIsAdmin(false)
    setOnline(true)
    setNow(Date.now())
    setView('map')
    setSheets([])
    setArmed(null)
    setBusy(null)
  }, [userId])

  useEffect(() => {
    if (!userId) {
      setSeenAt(0)
      return
    }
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
    if (!userId) return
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

  useEffect(() => {
    document.body.classList.toggle('still', !motion)
    return () => document.body.classList.remove('still')
  }, [motion])

  useEffect(() => {
    document.body.classList.toggle('plain', plainText)
    return () => document.body.classList.remove('plain')
  }, [plainText])

  // Each query lands on its own, so one failing or slow query never holds back the others.
  const refresh = useCallback(async () => {
    const gen = ++refreshGen.current
    const load = async <T,>(query: Promise<T>, apply: (value: T) => void) => {
      const value = await query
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
    const results = await Promise.allSettled([
      load(fetchHubs(), (next) => { setHubs(next); checkArmed('hub', next) }),
      load(fetchCards(), (next) => { setCards(next); checkArmed('card', next) }),
      load(fetchMarkets(), setMarkets),
      load(fetchBalance(), setBalance),
      load(fetchSales(), setSales),
      ...(lossQuery ? [load(lossQuery, setLosses)] : []),
      load(fetchClans(), setClans),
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
  }, [notify, userId])

  useEffect(() => {
    if (!session) return

    void refresh()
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
  }, [session, refresh])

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
      notify(success, 'success')
      await refresh()
      return true
    } catch (error) {
      showError(error)
      await refresh()
      return false
    } finally {
      busyRef.current = null
      setBusy(null)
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
        await refresh()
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
        showError(error)
        if (error instanceof GameError && error.code === 'price_changed') await refresh()
      } finally {
        busyRef.current = null
        setBusy(null)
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
        notify(claimed > 0 ? `+${formatTokens(claimed)} Tokens rent` : 'Nothing to claim yet', 'success')
        await refresh()
      } catch (error) {
        showError(error)
      } finally {
        busyRef.current = null
        setBusy(null)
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
        notify(`Retired ${asset.name}`, 'success')
        await refresh()
      } catch (error) {
        showError(error)
        if (error instanceof GameError && error.code === 'asset_unavailable') await refresh()
      } finally {
        busyRef.current = null
        setBusy(null)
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

  const setMotion = useCallback((on: boolean) => { setMotionState(on); writeFlag('motion', on) }, [])
  const setPlainText = useCallback((on: boolean) => { setPlainTextState(on); writeFlag('plain', on) }, [])

  const signOut = useCallback(() => {
    void supabase.auth.signOut().then(({ error }) => {
      if (error) showError(error)
    })
  }, [showError])

  const handleSignIn = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'discord',
      // Back to wherever the app is served from: the site root in dev, /culture-wars/ on Pages.
      options: { redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}` },
    })
    if (error) showError(error)
  }, [showError])

  const ready = hubs.length > 0 && cards.length > 0 && clans !== null
  const top = sheets.length > 0 ? sheets[sheets.length - 1] : null
  let sheetTitle = ''
  if (top) {
    switch (top.name) {
      case 'creature':
        sheetTitle = cards.find((card) => String(card.id) === String(top.id))?.name ?? 'Creature'
        break
      case 'hub':
        sheetTitle = hubs.find((hub) => String(hub.id) === String(top.id))?.name ?? 'Hub'
        break
      case 'won':
        sheetTitle = top.from ? 'Taken' : 'Yours'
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

  if (!session) {
    return (
      <>
        <TitleScreen busy={session === undefined || hasAuthCode} onSignIn={() => void handleSignIn()} />
        <Toasts toast={toast} onDismiss={dismissToast} />
      </>
    )
  }

  const game: Game = {
    me: userId ?? '',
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
              You're offline. Showing the last prices we have. Buying is paused.
            </div>
          )}
          {view === 'map' && <MapScreen />}
          {view === 'exchange' && <ExchangeScreen />}
          {view === 'vault' && <VaultScreen />}
          {view === 'clan' && <ClanScreen />}
          {view === 'ranks' && <RanksScreen />}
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

export default App

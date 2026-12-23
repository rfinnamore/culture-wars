import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import './App.css'
import './Clans.css'
import './Culture.css'
import './Ranks.css'
import { adminRetire, buyout, claimRent, fetchBalance, fetchCards, fetchClans, fetchConfig, fetchEvents, fetchHubEdges, fetchHubs, fetchIsAdmin, fetchMarkets, fetchSales, fetchSieges, fetchStrongholds, GameError } from './lib/api'
import type { Card, Clan, GameConfig, GameEvent, Hub, HubEdge, Market, Sale, Siege, StrongholdHub } from './lib/api'
import { formatTokens, friendlyError } from './lib/format'
import { supabase } from './lib/supabase'
import { clansByPlayer } from './lib/war'
import { AdminView } from './components/AdminView'
import { CardDetail } from './components/CardDetail'
import { CardsView } from './components/CardsView'
import { ClansView } from './components/ClansView'
import { Feed } from './components/Feed'
import { Header } from './components/Header'
import { HubCard } from './components/HubCard'
import { HubPanel } from './components/HubPanel'
import { Landing } from './components/Landing'
import { MapView } from './components/MapView'
import { NextStep } from './components/NextStep'
import { RanksView } from './components/RanksView'
import { Tabs } from './components/Tabs'
import type { View } from './components/Tabs'
import { Toasts } from './components/Toasts'
import type { ToastMessage } from './components/Toasts'
import { Vault } from './components/Vault'

interface ArmedBuy {
  kind: string
  assetId: string
  price: number
}

const OFFLINE = 'Could not reach the server. Retrying.'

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

function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [hubs, setHubs] = useState<Hub[]>([])
  const [edges, setEdges] = useState<HubEdge[] | null>(null)
  const [cards, setCards] = useState<Card[]>([])
  const [markets, setMarkets] = useState<Market[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [clans, setClans] = useState<Clan[] | null>(null)
  const [sieges, setSieges] = useState<Siege[]>([])
  const [strongholds, setStrongholds] = useState<StrongholdHub[]>([])
  const [events, setEvents] = useState<GameEvent[]>([])
  const [config, setConfig] = useState<GameConfig | null>(null)
  const [balance, setBalance] = useState<number | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [activeView, setActiveView] = useState<View>('map')
  const [mapMode, setMapMode] = useState<'map' | 'list'>('map')
  const [openHubId, setOpenHubId] = useState<string | null>(null)
  const [activeMarket, setActiveMarket] = useState<string | null>(null)
  const [openCardId, setOpenCardId] = useState<string | null>(null)
  const [armed, setArmed] = useState<ArmedBuy | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const toastId = useRef(0)
  const refreshGen = useRef(0)
  const failing = useRef(false)
  const edgesRef = useRef<HubEdge[] | null>(null)
  const configRef = useRef<GameConfig | null>(null)
  const userId = session?.user.id ?? null
  const hasAuthCode = new URLSearchParams(window.location.search).has('code')
  const clanOf = useMemo(() => clansByPlayer(clans), [clans])

  useEffect(() => {
    let active = true
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      if (!data.session && new URLSearchParams(window.location.search).has('code')) {
        // The code exchange failed (expired link, provider error, closed tab and reopened).
        stripAuthParams()
        toastId.current += 1
        setToast({ id: toastId.current, text: 'Sign in did not finish. Try again.', kind: 'error' })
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
  }, [])

  // Switching accounts (or signing out) must never show the previous account's data.
  useEffect(() => {
    refreshGen.current += 1
    failing.current = false
    edgesRef.current = null
    configRef.current = null
    setHubs([])
    setEdges(null)
    setCards([])
    setMarkets([])
    setSales([])
    setClans(null)
    setSieges([])
    setStrongholds([])
    setEvents([])
    setConfig(null)
    setBalance(null)
    setIsAdmin(false)
    setNow(Date.now())
    setActiveView('map')
    setMapMode('map')
    setOpenHubId(null)
    setActiveMarket(null)
    setOpenCardId(null)
    setArmed(null)
    setBusy(null)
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

  const notify = useCallback((text: string, kind: ToastMessage['kind']) => {
    toastId.current += 1
    setToast({ id: toastId.current, text, kind })
  }, [])

  useEffect(() => {
    if (!toast || toast.kind === 'error') return
    const timeout = window.setTimeout(() => setToast(null), 5000)
    return () => window.clearTimeout(timeout)
  }, [toast])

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
      prev?.kind === kind && !assets.some((asset) => asset.id === prev.assetId && asset.current_price === prev.price) ? null : prev)

    // Edges never change during a season, so fetch them only until the first success.
    const edgeQuery = edgesRef.current === null ? fetchHubEdges() : null
    const configQuery = configRef.current === null ? fetchConfig() : null
    const results = await Promise.allSettled([
      load(fetchHubs(), (next) => { setHubs(next); checkArmed('hub', next) }),
      load(fetchCards(), (next) => { setCards(next); checkArmed('card', next) }),
      load(fetchMarkets(), setMarkets),
      load(fetchBalance(), setBalance),
      load(fetchSales(), setSales),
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
      if (failing.current) setToast((prev) => (prev?.text === OFFLINE ? null : prev))
      failing.current = false
    } else if (!failing.current) {
      failing.current = true
      notify(OFFLINE, 'error')
    }
  }, [notify])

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

  useEffect(() => {
    if (activeView !== 'map' || mapMode !== 'map' || openHubId === null) return
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [activeView, mapMode, openHubId])

  const showError = useCallback((error: unknown) => {
    if (error instanceof GameError) {
      notify(friendlyError(error.code), 'error')
    } else {
      console.error(error)
      notify(friendlyError('unknown'), 'error')
    }
  }, [notify])

  const runAction = async (key: string, action: () => Promise<void>, success: string) => {
    if (busy !== null) return
    setBusy(key)
    try {
      await action()
      notify(success, 'success')
      await refresh()
    } catch (error) {
      showError(error)
      await refresh()
    } finally {
      setBusy(null)
    }
  }

  const handleBuyClick = async (asset: Hub | Card) => {
    if (busy !== null) return
    if (!armed || armed.assetId !== asset.id || armed.price !== asset.current_price) {
      setArmed({ kind: asset.kind, assetId: asset.id, price: asset.current_price })
      return
    }

    const maxPrice = armed.price
    setArmed(null)
    setBusy(`buy:${asset.id}`)
    try {
      const paid = await buyout(asset.id, maxPrice)
      notify(`Bought ${asset.name} for ${formatTokens(paid)} T`, 'success')
      await refresh()
    } catch (error) {
      showError(error)
      if (error instanceof GameError && error.code === 'price_changed') await refresh()
    } finally {
      setBusy(null)
    }
  }

  const handleClaim = async (assetId: string) => {
    if (busy !== null) return
    setBusy(`claim:${assetId}`)
    try {
      const claimed = await claimRent()
      notify(claimed > 0 ? `+${formatTokens(claimed)} Tokens rent` : 'Nothing to claim yet', 'success')
      await refresh()
    } catch (error) {
      showError(error)
    } finally {
      setBusy(null)
    }
  }

  const handleRetire = async (asset: Hub | Card) => {
    if (busy !== null) return
    setBusy(`retire:${asset.id}`)
    try {
      await adminRetire(asset.id)
      notify(`Retired ${asset.name}`, 'success')
      await refresh()
    } catch (error) {
      showError(error)
      if (error instanceof GameError && error.code === 'asset_unavailable') await refresh()
    } finally {
      setBusy(null)
    }
  }

  const handleSignIn = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'discord',
      // Back to wherever the app is served from: the site root in dev, /culture-wars/ on Pages.
      options: { redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}` },
    })
    if (error) showError(error)
  }

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) showError(error)
  }

  const closeDetail = useCallback(() => setOpenCardId(null), [])
  const closeHub = useCallback(() => setOpenHubId(null), [])
  const openHubOnMap = useCallback((hubId: string) => {
    setActiveView('map')
    setMapMode('map')
    setOpenHubId(hubId)
  }, [])
  const openCard = cards.find((card) => card.id === openCardId)
  const openHub = hubs.find((hub) => hub.id === openHubId)
  const myClan = clans?.find((clan) => clan.members.some((member) => member.user_id === session?.user.id)) ?? null
  const ready = hubs.length > 0 && cards.length > 0 && clans !== null

  if (!session) {
    return (
      <>
        <Landing busy={session === undefined || hasAuthCode} onSignIn={() => void handleSignIn()} />
        <Toasts toast={toast} onDismiss={() => setToast(null)} />
      </>
    )
  }

  return (
    <div className="game-shell">
      <Header username={displayName(session)} balance={balance} clanTag={myClan?.tag} onSignOut={() => void handleSignOut()} />
      <Tabs active={activeView} isAdmin={isAdmin} onChange={setActiveView} />
      {activeView === 'map' && (
        <>
          <main className={mapMode === 'map' ? 'game-layout map-layout' : 'game-layout'}>
            <section className="board-panel" aria-labelledby="board-heading">
              <div className="section-heading board-heading">
                <div>
                  <span className="eyebrow">Global market</span>
                  <h1 id="board-heading">World map</h1>
                </div>
                <div className="map-heading-meta">
                  <span className="hub-count">{hubs.length} hubs</span>
                  <div className="map-mode-toggle" role="group" aria-label="Map or list">
                    <button type="button" aria-pressed={mapMode === 'map'} onClick={() => setMapMode('map')}>
                      Map
                    </button>
                    <button type="button" aria-pressed={mapMode === 'list'} onClick={() => setMapMode('list')}>
                      List
                    </button>
                  </div>
                </div>
              </div>
              <NextStep
                key={session.user.id}
                userId={session.user.id}
                hubs={hubs}
                cards={cards}
                inClan={myClan !== null}
                config={config}
                ready={ready}
                onGo={(view) => setActiveView(view)}
              />
              {mapMode === 'map' ? (
                <MapView
                  hubs={hubs}
                  edges={edges ?? []}
                  userId={session.user.id}
                  selectedId={openHubId}
                  onSelect={setOpenHubId}
                  clanOf={clanOf}
                  sieges={sieges}
                  strongholds={strongholds}
                  now={now}
                />
              ) : (
                <div className="hub-grid">
                  {hubs.map((hub) => (
                    <HubCard
                      key={hub.id}
                      hub={hub}
                      isMine={hub.owner_id === session.user.id}
                      clan={hub.owner_id !== null ? clanOf.get(hub.owner_id) ?? null : null}
                      now={now}
                      armed={armed?.assetId === hub.id && armed.price === hub.current_price}
                      busy={busy === `buy:${hub.id}` || busy === `claim:${hub.id}`}
                      locked={busy !== null}
                      onBuyClick={(selectedHub) => void handleBuyClick(selectedHub)}
                      onClaim={(assetId) => void handleClaim(assetId)}
                    />
                  ))}
                </div>
              )}
            </section>
            <Feed sales={sales} events={events} />
          </main>
          {mapMode === 'map' && openHub && (
            <HubPanel
              hub={openHub}
              isMine={openHub.owner_id === session.user.id}
              armed={armed?.assetId === openHub.id && armed.price === openHub.current_price}
              busy={busy === `buy:${openHub.id}` || busy === `claim:${openHub.id}`}
              locked={busy !== null}
              onBuyClick={(selectedHub) => void handleBuyClick(selectedHub)}
              onClaim={(assetId) => void handleClaim(assetId)}
              onClose={closeHub}
              userId={session.user.id}
              myClan={myClan}
              clanOf={clanOf}
              sieges={sieges}
              strongholds={strongholds}
              hubs={hubs}
              edges={edges ?? []}
              clans={clans ?? []}
              config={config}
              now={now}
              balance={balance}
              actionBusy={busy}
              onAction={(key, action, success) => void runAction(key, action, success)}
            />
          )}
        </>
      )}
      {activeView === 'clans' && (
        <main className="cards-layout">
          <ClansView
            clans={clans}
            userId={session.user.id}
            balance={balance}
            config={config}
            busy={busy}
            onAction={(key, action, success) => void runAction(key, action, success)}
            hubs={hubs}
            strongholds={strongholds}
            sieges={sieges}
            now={now}
            onOpenHub={openHubOnMap}
          />
        </main>
      )}
      {activeView === 'cards' && (
        <main className="cards-layout">
          <CardsView
            cards={cards}
            markets={markets}
            userId={session.user.id}
            activeMarket={activeMarket}
            armedAssetId={armed?.assetId ?? null}
            armedPrice={armed?.price ?? null}
            busy={busy}
            onMarketSelect={setActiveMarket}
            onBuyClick={(card) => void handleBuyClick(card)}
            onOpen={setOpenCardId}
          />
        </main>
      )}
      {activeView === 'ranks' && (
        <main className="cards-layout">
          <RanksView
            hubs={hubs}
            cards={cards}
            clans={clans}
            clanOf={clanOf}
            strongholds={strongholds}
            userId={session.user.id}
          />
        </main>
      )}
      {activeView === 'vault' && (
        <main className="cards-layout">
          <Vault
            cards={cards}
            hubs={hubs}
            markets={markets}
            userId={session.user.id}
            onBuyClick={(card) => void handleBuyClick(card)}
            onOpen={setOpenCardId}
          />
        </main>
      )}
      {isAdmin && activeView === 'admin' && (
        <main className="cards-layout">
          <AdminView
            assets={[...hubs, ...cards]}
            markets={markets}
            userId={session.user.id}
            busy={busy}
            onRetire={(asset) => void handleRetire(asset)}
          />
        </main>
      )}
      {openCard && (
        <CardDetail
          card={openCard}
          market={markets.find((market) => market.id === openCard.market_id)}
          isMine={openCard.owner_id === session.user.id}
          armed={armed?.assetId === openCard.id && armed.price === openCard.current_price}
          busy={busy === `buy:${openCard.id}`}
          locked={busy !== null}
          onBuyClick={(card) => void handleBuyClick(card)}
          onClose={closeDetail}
        />
      )}
      <Toasts toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}

export default App

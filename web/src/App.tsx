import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import './App.css'
import { buyout, claimRent, fetchBalance, fetchHubs, fetchSales, GameError } from './lib/api'
import type { Hub, Sale } from './lib/api'
import { formatTokens, friendlyError } from './lib/format'
import { supabase } from './lib/supabase'
import { Feed } from './components/Feed'
import { Header } from './components/Header'
import { HubCard } from './components/HubCard'
import { Landing } from './components/Landing'
import { Toasts } from './components/Toasts'
import type { ToastMessage } from './components/Toasts'

interface ArmedBuy {
  assetId: string
  price: number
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

function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [hubs, setHubs] = useState<Hub[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [balance, setBalance] = useState(0)
  const [armed, setArmed] = useState<ArmedBuy | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [hintVisible, setHintVisible] = useState(true)
  const toastId = useRef(0)
  const refreshGen = useRef(0)
  const failing = useRef(false)
  const userId = session?.user.id ?? null
  const hasAuthCode = new URLSearchParams(window.location.search).has('code')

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
    setHubs([])
    setSales([])
    setBalance(0)
    setArmed(null)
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

  const refresh = useCallback(async () => {
    const gen = ++refreshGen.current
    try {
      const [nextHubs, nextBalance, nextSales] = await Promise.all([
        fetchHubs(),
        fetchBalance(),
        fetchSales(),
      ])
      if (gen !== refreshGen.current) return // a newer refresh or an account change superseded this one
      failing.current = false
      setHubs(nextHubs)
      setBalance(nextBalance)
      setSales(nextSales)
      // Keep an armed Confirm only while its price is still the one on screen.
      setArmed((prev) =>
        prev && nextHubs.some((h) => h.id === prev.assetId && h.current_price === prev.price) ? prev : null,
      )
    } catch (error) {
      if (gen !== refreshGen.current) return
      console.error(error)
      if (!failing.current) {
        failing.current = true
        notify('Could not reach the server. Retrying.', 'error')
      }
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

  const showError = useCallback((error: unknown) => {
    if (error instanceof GameError) {
      notify(friendlyError(error.code), 'error')
    } else {
      console.error(error)
      notify(friendlyError('unknown'), 'error')
    }
  }, [notify])

  const handleBuyClick = async (hub: Hub) => {
    if (busy !== null) return
    if (!armed || armed.assetId !== hub.id || armed.price !== hub.current_price) {
      setArmed({ assetId: hub.id, price: hub.current_price })
      return
    }

    const maxPrice = armed.price
    setArmed(null)
    setBusy(`buy:${hub.id}`)
    try {
      const paid = await buyout(hub.id, maxPrice)
      notify(`Bought ${hub.name} for ${formatTokens(paid)} T`, 'success')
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
      <Header username={displayName(session)} balance={balance} onSignOut={() => void handleSignOut()} />
      <main className="game-layout">
        <section className="board-panel" aria-labelledby="board-heading">
          <div className="section-heading board-heading">
            <div>
              <span className="eyebrow">Global market</span>
              <h1 id="board-heading">Hub board</h1>
            </div>
            <span className="hub-count">{hubs.length} hubs</span>
          </div>
          {hintVisible && (
            <div className="first-hint">
              <p>Anyone can buy your hub if they pay its price. Keep some Tokens spare.</p>
              <button type="button" onClick={() => setHintVisible(false)}>Dismiss</button>
            </div>
          )}
          <div className="hub-grid">
            {hubs.map((hub) => (
              <HubCard
                key={hub.id}
                hub={hub}
                isMine={hub.owner_id === session.user.id}
                armed={armed?.assetId === hub.id && armed.price === hub.current_price}
                busy={busy === `buy:${hub.id}` || busy === `claim:${hub.id}`}
                locked={busy !== null}
                onBuyClick={(selectedHub) => void handleBuyClick(selectedHub)}
                onClaim={(assetId) => void handleClaim(assetId)}
              />
            ))}
          </div>
        </section>
        <Feed sales={sales} />
      </main>
      <Toasts toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}

export default App

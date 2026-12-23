import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { GameError } from './lib/api'
import { friendlyError } from './lib/format'
import { supabase } from './lib/supabase'
import { Toasts } from './ui/Toasts'
import type { Toast } from './ui/Toasts'
import { TitleScreen } from './screens/TitleScreen'
import { Shell } from './Shell'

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

/** Removes OAuth callback parameters so a retry starts clean. */
function stripAuthParams(): void {
  const url = new URL(window.location.href)
  for (const key of ['code', 'error', 'error_code', 'error_description', 'state']) url.searchParams.delete(key)
  history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
}

function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [toast, setToast] = useState<Toast | null>(null)
  const [motion, setMotionState] = useState(() => readFlag('motion', true))
  const [plainText, setPlainTextState] = useState(() => readFlag('plain', false))
  const toastId = useRef(0)
  const hasAuthCode = new URLSearchParams(window.location.search).has('code')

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

  useEffect(() => {
    document.body.classList.toggle('still', !motion)
    return () => document.body.classList.remove('still')
  }, [motion])

  useEffect(() => {
    document.body.classList.toggle('plain', plainText)
    return () => document.body.classList.remove('plain')
  }, [plainText])

  const setMotion = useCallback((on: boolean) => { setMotionState(on); writeFlag('motion', on) }, [])
  const setPlainText = useCallback((on: boolean) => { setPlainTextState(on); writeFlag('plain', on) }, [])

  const showError = useCallback((error: unknown) => {
    if (error instanceof GameError) {
      notify(friendlyError(error.code), 'error')
    } else {
      console.error(error)
      notify(friendlyError('unknown'), 'error')
    }
  }, [notify])

  const handleSignIn = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'discord',
      // Back to wherever the app is served from: the site root in dev, /culture-wars/ on Pages.
      options: { redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}` },
    })
    if (error) showError(error)
  }, [showError])

  if (!session) {
    return (
      <>
        <TitleScreen busy={session === undefined || hasAuthCode} onSignIn={() => void handleSignIn()} />
        <Toasts toast={toast} onDismiss={dismissToast} />
      </>
    )
  }

  return (
    <Shell
      key={session.user.id}
      session={session}
      motion={motion}
      setMotion={setMotion}
      plainText={plainText}
      setPlainText={setPlainText}
    />
  )
}

export default App

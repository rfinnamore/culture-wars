// The turf war, played against the server. Loaded instead of the old game when the build says VITE_TURF=1 (docs/state/ROADMAP.md, M5.3).
import './globals.js'
import './shared/rules.js'
import './shared/fight.js'
import './shared/drawing.js'
import './shared/icons.js'
import './shared/map-maths.js'
import './kit.js'
import './app.js'
import './start.js'
import './map.js'
import './place.js'
import './battle.js'
import './night.js'
import './creatures.js'
import './exchange.js'
import './effects.js'
import './shared/shell.css'
import './shared/ui.css'
import './shared/map.css'
import './shared/place.css'
import './shared/battle.css'
import './shared/night.css'
import './shared/creatures.css'
import './shared/exchange.css'
import './shared/start.css'
import './live.css'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase.ts'
import { createNet, type Answer, type Ask } from './net.ts'

declare const App: { start(net: object): Promise<void>; refresh(): Promise<void>; toast(text: string, bad?: boolean): void }

/** The only way to the server. */
const ask: Ask = async (fn, args) => {
  const { data, error, status } = await supabase.schema('turf_api').rpc(fn, args)
  if (!error) return data as Answer
  if (status === 0 || status >= 502 || status === 408 || status === 429) throw error
  console.error(fn, error)
  return { ok: false, why: 'broken' } // the server heard it and undid it
}

document.title = 'Culture Wars'
await App.start({
  ...createNet(ask),
  signedIn: async () => { const { data, error } = await supabase.auth.getSession(); return data.session ? true : error && isAuthRetryableFetchError(error) ? null : false },
  signIn: async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: `${location.origin}${import.meta.env.BASE_URL}` } })
    if (error) App.toast('Signing in didn’t work. Try again.', true)
  },
  signOut: () => supabase.auth.signOut(),
})
supabase.auth.onAuthStateChange((event) => {
  // The sign-in code in the address works once; a reload must not try it again.
  if (event === 'SIGNED_IN') history.replaceState(null, '', location.pathname)
  if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(() => void App.refresh(), 0) // not inside the callback: supabase holds a lock there
})

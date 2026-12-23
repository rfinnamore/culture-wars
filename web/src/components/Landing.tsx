interface LandingProps {
  busy: boolean
  onSignIn: () => void
}

export function Landing({ busy, onSignIn }: LandingProps) {
  return (
    <main className="landing">
      <div className="landing-mark">CW / 001</div>
      <h1>CULTURE WARS</h1>
      <p>Buy the world's cities out from under each other.</p>
      <button className="primary-button" type="button" onClick={onSignIn} disabled={busy}>
        {busy ? 'Signing you in...' : 'Sign in with Discord'}
      </button>
    </main>
  )
}

import { Btn } from '../ui/Btn'
import { Scene } from '../ui/Scene'
import { Sprite } from '../ui/Sprite'
import './map.css'

export interface TitleScreenProps {
  busy: boolean
  onSignIn: () => void
}

const CAST = [
  { v: 1, species: 'fafnir', parts: '0000', mutation: 'none', nature: 'loyal', note: 0 },
  { v: 1, species: 'ares', parts: '0000', mutation: 'none', nature: 'brash', note: 0 },
  { v: 1, species: 'seraph', parts: '0000', mutation: 'none', nature: 'stoic', note: 0 },
]

export function TitleScreen({ busy, onSignIn }: TitleScreenProps) {
  return (
    <div className="mp-title">
      <div className="mp-title-sky">
        <Scene biome="neon-grid" />
        <span className="shade" />
        <div className="mp-title-head">
          <h1>Culture Wars</h1>
          <p className="mp-title-line">Own the myth until someone takes it.</p>
        </div>
        <div className="mp-title-cast" aria-hidden="true">
          {CAST.map((creature, index) => (
            <Sprite key={creature.species} genome={creature} size={index === 1 ? 176 : 88} />
          ))}
        </div>
      </div>
      <div className="mp-title-copy">
        <Btn kind="gold" wide disabled={busy} onClick={onSignIn}>
          {busy ? 'Signing in...' : 'Sign in with Discord'}
        </Btn>
        <p className="small muted">Free to play. Tokens have no cash value.</p>
      </div>
    </div>
  )
}

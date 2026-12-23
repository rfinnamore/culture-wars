import { useGame } from '../game'
import { Btn } from '../ui/Btn'
import { Segments } from '../ui/Segments'
import { Win } from '../ui/Win'
import './social.css'

export function SettingsSheet() {
  const game = useGame()
  return (
    <div className="stack">
      <Win>
        <div className="field">
          <span>Motion</span>
          <Segments
            label="Motion"
            items={[['on', 'On'], ['off', 'Off']]}
            value={game.motion ? 'on' : 'off'}
            onPick={(next) => game.setMotion(next === 'on')}
          />
        </div>
        <div className="field">
          <span>Text</span>
          <Segments
            label="Text"
            items={[['pixel', 'Pixel'], ['plain', 'Plain']]}
            value={game.plainText ? 'plain' : 'pixel'}
            onPick={(next) => game.setPlainText(next === 'plain')}
          />
        </div>
      </Win>
      <Win>
        <Btn wide onClick={() => game.open({ name: 'help' })}>
          How to play
        </Btn>
        {game.isAdmin && (
          <Btn wide onClick={() => game.open({ name: 'admin' })}>
            Admin
          </Btn>
        )}
        <Btn wide onClick={game.signOut}>
          Sign out
        </Btn>
      </Win>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useGame } from '../game'
import { fetchCardHistory } from '../lib/api'
import type { CardSale } from '../lib/api'
import { BIOMES, STATS, natureOf, readCreature } from '../lib/creatures'
import { formatTokens, timeAgo } from '../lib/format'
import { Btn } from '../ui/Btn'
import { Habitat } from '../ui/Habitat'
import { Rarity } from '../ui/Rarity'
import { Say } from '../ui/Say'
import { Scene } from '../ui/Scene'
import { Segments } from '../ui/Segments'
import { Sprite } from '../ui/Sprite'
import { StatBars } from '../ui/StatBars'
import { Tok } from '../ui/Tok'
import { Win } from '../ui/Win'
import './market.css'

export interface CreatureSheetProps {
  id: string
}

const MUTATIONS: Record<string, string> = { shiny: 'Shiny', albino: 'Albino', glitch: 'Glitch' }

type DetailTab = 'about' | 'stats' | 'record'
type HistoryState = {
  key: string
  cardId: string
  sales: CardSale[]
  status: 'ready' | 'error'
}

function percent(bps: number): string {
  const whole = Math.floor(bps / 100)
  const rem = bps % 100
  if (rem === 0) return `${whole}%`
  return `${whole}.${String(rem).padStart(2, '0').replace(/0$/, '')}%`
}

export function CreatureSheet({ id }: CreatureSheetProps) {
  const game = useGame()
  const [tab, setTab] = useState<DetailTab>('about')
  const [attempt, setAttempt] = useState(0)
  const [history, setHistory] = useState<HistoryState>({ key: '', cardId: '', sales: [], status: 'ready' })

  const card = game.cards.find((item) => String(item.id) === String(id)) ?? null
  const cardId = card ? String(card.id) : ''
  const ownerKey = card ? String(card.owner_id ?? '') : ''
  const price = card?.current_price ?? 0
  const requestKey = `${cardId}|${ownerKey}|${price}|${attempt}`

  useEffect(() => {
    if (!cardId) return
    let active = true
    void fetchCardHistory(cardId)
      .then((sales) => {
        if (active) setHistory({ key: requestKey, cardId, sales, status: 'ready' })
      })
      .catch((error: unknown) => {
        console.error(error)
        if (active) {
          setHistory((prev) => ({
            key: requestKey,
            cardId,
            sales: prev.cardId === cardId ? prev.sales : [],
            status: 'error',
          }))
        }
      })
    return () => {
      active = false
    }
  }, [cardId, requestKey])

  const creature = card ? readCreature(card.genome) : null
  const genome = creature?.genome ?? null
  const species = creature?.species ?? null
  if (!card) {
    return (
      <div className="stack">
        <Win>
          <p>This one is gone.</p>
        </Win>
      </div>
    )
  }

  const nature = genome ? natureOf(genome) : null
  const mine = card.owner_id !== null && String(card.owner_id) === game.me
  const mutation = genome ? MUTATIONS[genome.mutation] : undefined
  const market = game.markets.find((item) => item.id === card.market_id) ?? null
  const exchange = market?.name.endsWith(' Dawn') ? 'Dawn' : market?.name.endsWith(' Dusk') ? 'Dusk' : null
  const shares = game.cards.filter((item) => item.market_id === card.market_id).length
  const line = species ? species.voice[mine ? 'idle2' : 'idle'] ?? '' : ''
  const armed = game.armed !== null
    && String(game.armed.assetId) === String(card.id)
    && game.armed.price === card.current_price
  const short = game.wallet !== null && game.wallet < card.current_price
  const blocked = game.busy !== null || !game.online || game.wallet === null || short

  let buyNote: string | undefined
  if (game.busy !== null) buyNote = 'Another action is still running.'
  else if (!game.online) buyNote = "You're offline. Try again in a moment."
  else if (game.wallet === null) buyNote = 'Loading your wallet.'
  else if (short) buyNote = `You need ${formatTokens(card.current_price - (game.wallet ?? 0))} more Tokens`
  else if (armed) buyNote = 'Tap again to pay'

  const sales = history.cardId === cardId ? history.sales : []
  const status = history.key === requestKey ? history.status : 'loading'
  const ownerName = mine
    ? 'You'
    : card.owner_id === null
      ? 'Nobody'
      : card.owner?.username ?? 'Unknown owner'
  const buyerKey = (sale: CardSale): string => {
    const id = (sale as CardSale & { buyer_id?: unknown }).buyer_id
    if (typeof id === 'string' && id.length > 0) return id
    return sale.buyer?.username ?? 'Unknown player'
  }
  const owners = new Set(sales.map(buyerKey)).size
  const topPrice = Math.max(0, ...sales.map((sale) => sale.price))
  const limited = sales.length >= 30

  const recordPanel = (
    <>
      <dl className="row small mk-record-stats">
        <div>
          <dt className="muted">{limited ? 'Owners, last 30 sales' : 'Owners'}</dt>
          <dd className="px mk-record-number">{owners}</dd>
        </div>
        <div>
          <dt className="muted">{limited ? 'Top price, last 30 sales' : 'Top price'}</dt>
          <dd className="px mk-record-number">{formatTokens(topPrice)}</dd>
        </div>
      </dl>
      {status === 'error' && (
        <div className="stack mk-history-error">
          <p className="small">Could not load history.</p>
          <Btn onClick={() => setAttempt((value) => value + 1)}>Try again</Btn>
        </div>
      )}
      {status === 'loading' && sales.length === 0 && (
        <p className="muted">Loading history...</p>
      )}
      {status === 'ready' && sales.length === 0 && (
        <p className="muted">Nobody has owned this one yet.</p>
      )}
      {sales.length > 0 && (
        <ol className="list">
          {sales.map((sale) => {
            const buyer = sale.buyer?.username ?? 'Unknown player'
            const seller = sale.seller?.username ?? null
            return (
              <li className="line" key={sale.id}>
                <span className="grow">
                  <b>{buyer}</b>
                  {seller ? ` took it from ${seller}` : ' was the first owner'}
                  <span className="muted small mk-sub">{` · ${timeAgo(sale.created_at, game.now)}`}</span>
                </span>
                <Tok n={sale.price} size={14} />
              </li>
            )
          })}
        </ol>
      )}
    </>
  )

  return (
    <div className="stack">
      <div className="stage mk-stage">
        <Scene biome={species?.biome ?? 'solar-dunes'} />
        <span className="shade" aria-hidden="true" />
        <div className="hero">
          <Sprite genome={card.genome} size={192} alive />
        </div>
      </div>
      <Say name={card.name} line={line} />
      <div className="row">
        {species && <span className="px">{species.name}</span>}
        {species && <span className="muted small">{species.kind}</span>}
        <Rarity rarity={card.rarity} />
        {mutation && <span className="tag mk-mut">{mutation}</span>}
        {species && <Habitat biome={species.biome} />}
      </div>
      <Win>
        <div className="row">
          <div>
            <div className="muted small">{mine ? 'Anyone can take it for' : 'Price'}</div>
            <div className="mk-price"><Tok n={card.current_price} size={24} /></div>
          </div>
          <div className="right mk-owner">
            <div className="muted small">Owner</div>
            <b className={mine ? 'tag mine' : ''}>{ownerName}</b>
          </div>
        </div>
        {mine ? (
          game.config && (
            <p className="small muted">
              {`If someone buys it, you get the price minus a ${percent(game.config.fee_bps)} fee.`}
            </p>
          )
        ) : (
          <Btn
            kind={armed ? 'armed' : 'gold'}
            wide
            disabled={blocked}
            note={buyNote}
            onClick={() => game.buy(card)}
          >
            {armed
              ? `Confirm: ${formatTokens(card.current_price)} Tokens`
              : card.owner_id === null
                ? 'Buy'
                : 'Buy it out'}
          </Btn>
        )}
        {species && market && exchange && (
          <p className="small muted">
            {`One of ${shares} shares in ${BIOMES[species.biome] ?? species.biome} · ${exchange}. The pool holds ${formatTokens(market.pool)} Tokens and splits once a day.`}
          </p>
        )}
      </Win>
      {species && genome && nature ? (
        <>
          <Segments
            label="Details"
            items={[['about', 'About'], ['stats', 'Stats'], ['record', 'Record']]}
            value={tab}
            onPick={(next) => {
              if (next === 'about' || next === 'stats' || next === 'record') setTab(next)
            }}
          />
          <Win>
            {tab === 'about' && (
              <>
                <p>{species.look}</p>
                <p className="muted">{species.notes[genome.note]}</p>
                <div className="well stack mk-nature">
                  <h3>{`${nature.name} nature`}</h3>
                  <p className="small">{nature.blurb}</p>
                </div>
              </>
            )}
            {tab === 'stats' && (
              <>
                <StatBars genome={genome} />
                <p className="small muted">
                  {`${nature.name}: ▲ ${STATS[nature.up]?.name ?? ''}, ▼ ${STATS[nature.down]?.name ?? ''}. Every species starts with the same total.`}
                </p>
                <p className="note small">Stats don't change price, dividends or rent.</p>
              </>
            )}
            {tab === 'record' && recordPanel}
          </Win>
        </>
      ) : (
        <Win>{recordPanel}</Win>
      )}
    </div>
  )
}

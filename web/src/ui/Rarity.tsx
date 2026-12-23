const NAMES: Record<string, string> = { common: 'Common', rare: 'Rare', epic: 'Epic', crown: 'Crown' }
const MARKS: Record<string, string> = { common: '●', rare: '◆', epic: '★', crown: '♛' }

export interface RarityProps {
  rarity: string
}

export function Rarity({ rarity }: RarityProps) {
  return (
    <span className={`tag ${rarity}`}>
      <span aria-hidden="true">{MARKS[rarity] ?? '●'}</span>
      {NAMES[rarity] ?? rarity}
    </span>
  )
}

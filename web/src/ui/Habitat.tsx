import { BIOMES } from '../lib/creatures'
import { Icon } from './Icon'

export interface HabitatProps {
  biome: string
}

export function Habitat({ biome }: HabitatProps) {
  return (
    <span className="tag">
      <Icon name={biome} size={14} />
      {BIOMES[biome] ?? biome}
    </span>
  )
}

import { Icon } from './Icon'

export interface TokProps {
  n: number
  size?: number
}

export function Tok({ n, size = 16 }: TokProps) {
  const value = Math.round(n).toLocaleString('en-US')
  return (
    <span className="tok">
      <Icon name="coin" size={size} />
      {value}
      <span className="sr"> Tokens</span>
    </span>
  )
}

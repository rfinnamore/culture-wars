export interface WonSheetProps {
  id: string
  from: string | null
  paid: number
}

export function WonSheet({ id, from, paid }: WonSheetProps) {
  void id
  void from
  void paid
  return <p>Taken sheet</p>
}

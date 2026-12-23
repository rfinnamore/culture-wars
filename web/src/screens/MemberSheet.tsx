export interface MemberSheetProps {
  userId: string
}

export function MemberSheet({ userId }: MemberSheetProps) {
  void userId
  return <p>Member sheet</p>
}

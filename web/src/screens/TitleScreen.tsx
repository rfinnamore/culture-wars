export interface TitleScreenProps {
  busy: boolean
  onSignIn: () => void
}

export function TitleScreen({ busy, onSignIn }: TitleScreenProps) {
  void busy
  void onSignIn
  return <h1>Culture Wars</h1>
}

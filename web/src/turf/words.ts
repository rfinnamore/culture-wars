// Every reason the server can give, in plain words. tests/web/turf-app.test.ts fails when the server has one that isn't here.
export const WHY: Record<string, string> = {
  already_lured: 'Somebody already lured this place today.', already_marched: 'It has marched already today.', already_started: 'This season has started. You can join the next one.',
  already_tried: 'You already tried that land today.', bad_move: 'Pick Strike, Block or Trick.', bad_plan: 'Use at least two different moves.', bad_request: 'That didn’t work. Try again.',
  broken: 'Something broke on our side. Nothing was lost. Try again.', clock_ran_out: 'The clock ran out.', closed_today: 'It was already fought over today.', display_full: 'You can only show three creatures.',
  finish_your_fight: 'Finish your fight first.', foe_in_fight: 'Somebody is fighting there right now. Try again in a few minutes.', full: 'All six seats are taken.', had_a_wall: 'This place already had its wall this season.',
  has_a_visitor: 'A visitor is already here.', hunted_today: 'It was already hunted today.', in_fight: 'There is a fight going on. Wait until it is over.', just_arrived: 'It only arrived today. It can march tomorrow.',
  last_day: 'It is the last day, so nobody would come.', no_fight: 'That fight is over.', no_marches_left: 'You have no marches left today.', no_room: 'You have no free place for another creature.', no_season: 'No season is on right now.',
  no_such_land: 'That land is not on the map.', no_visitor: 'The visitor has gone.', not_enough_tokens: 'You don’t have enough Tokens.', not_for_sale: 'Somebody else was faster. It is gone.', not_guarding: 'It isn’t on guard any more.',
  not_invited: 'This is a private test. Ask Ryan for a seat.', not_joined: 'Take a seat first.', not_on_display: 'It isn’t on display.', not_open: 'This season isn’t open.', not_started: 'The season hasn’t started yet.', not_tired: 'It isn’t tired.',
  not_your_land: 'That land isn’t yours any more.', not_yours: 'That creature isn’t yours any more.', nothing_to_do: 'Nothing to do.', offline: 'No connection. Check whether it worked before you try again.',
  other_login: 'You already play with another login.', out_of_reach: 'It isn’t next to your land.', paused: 'The game is paused for a moment. Nothing is lost.', price_is_higher: 'The price has changed. Look again.', request_reused: 'That didn’t work. Try again.',
  round_played: 'You already played that round.', season_over: 'The season is over.', three_in_twelve_hours: 'Three marches in twelve hours is the most. Rest a little.', tired: 'It is tired.', too_late: 'Night is about to fall. No more marches today.',
  try_again: 'Try that again.', used_this_season: 'You have used all of those this season.', used_today: 'You have used that today.', vault_full: 'There is no room in the Vault.', wrong_place: 'It can’t do that from where it is.',
  wrong_round: 'That round isn’t on yet.', your_land: 'That land is yours.',
}
export const why = (code: string | undefined) => WHY[code ?? ''] ?? WHY.broken

const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
/** "21:00", "tomorrow 21:00", "Sat 21:00", in the player's own time zone. */
export function when(at: number, now: number): string {
  const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5)
  return `${days === 0 ? '' : days === 1 ? 'tomorrow ' : `${new Date(at).toLocaleDateString('en', { weekday: 'short' })} `}${clock(at)}`
}
/** "4h 12m", "12m", "under a minute" */
export function left(ms: number): string {
  const m = Math.floor(ms / 6e4)
  return m < 1 ? 'under a minute' : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`
}
/** "2:41" */
export const seconds = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

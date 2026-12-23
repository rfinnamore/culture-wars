import { useEffect, useState } from 'react'
import { useGame } from '../game'
import { kickMember, setClanRole } from '../lib/api'
import type { ClanRole } from '../lib/api'
import { Btn } from '../ui/Btn'
import './social.css'

export interface MemberSheetProps {
  userId: string
}

type ActionId = 'officer' | 'member' | 'leader' | 'remove'

interface ArmedAction {
  userId: string
  action: ActionId
  role: ClanRole
}

const rolePhrase = (role: ClanRole): string =>
  role === 'leader' ? 'the leader' : role === 'officer' ? 'an officer' : 'a member'

export function MemberSheet({ userId }: MemberSheetProps) {
  const game = useGame()
  const [armed, setArmed] = useState<ArmedAction | null>(null)
  const clan = game.myClan
  const target = clan?.members.find((member) => member.user_id === userId)
  const elsewhere = game.clans?.flatMap((entry) => entry.members).find((member) => member.user_id === userId)
  const name = target?.profile?.username ?? elsewhere?.profile?.username ?? 'Player'
  const targetRole = target?.role

  useEffect(() => {
    setArmed(null)
  }, [userId])

  useEffect(() => {
    if (!armed) return
    if (armed.userId !== userId || !targetRole || targetRole !== armed.role) {
      setArmed(null)
      return
    }
    const timeout = window.setTimeout(() => setArmed(null), 5000)
    return () => window.clearTimeout(timeout)
  }, [armed, userId, targetRole])

  if (!clan || !target) {
    return <p className="muted">That player is not in your clan.</p>
  }

  const leader = game.myRole === 'leader'
  const actionBusy = game.busy !== null || !game.online
  const busyNote = !game.online ? "You're offline. Try again in a moment." : game.busy !== null ? 'One action at a time.' : undefined
  const rolePermission = leader ? undefined : 'Only the leader can change roles.'
  const removePermission = leader ? undefined : 'Only the leader can remove players.'

  const isArmed = (action: ActionId): boolean =>
    armed?.userId === userId && armed.action === action && armed.role === target.role

  const run = async (
    action: ActionId,
    success: string,
    call: () => Promise<void>,
  ) => {
    if (actionBusy) return
    if (!isArmed(action)) {
      setArmed({ userId, action, role: target.role })
      return
    }
    setArmed(null)
    const ok = await game.act(`member:${userId}:${action}`, call, success)
    if (ok) game.close()
  }

  const officerNote =
    rolePermission ?? (target.role === 'officer' ? 'Already an officer.' : busyNote)
  const memberNote =
    rolePermission ?? (target.role === 'member' ? 'Already a member.' : busyNote)
  const leaderNote = rolePermission ?? busyNote
  const removeNote = removePermission ?? busyNote

  return (
    <div className="stack">
      <p className="muted">{name} is {rolePhrase(target.role)}.</p>
      <Btn
        wide
        kind={isArmed('officer') ? 'armed' : undefined}
        disabled={officerNote !== undefined}
        note={officerNote}
        onClick={() => {
          void run('officer', `Made ${name} an officer`, () => setClanRole(userId, 'officer'))
        }}
      >
        {isArmed('officer') ? `Confirm: make ${name} an officer` : 'Make officer'}
      </Btn>
      <Btn
        wide
        kind={isArmed('member') ? 'armed' : undefined}
        disabled={memberNote !== undefined}
        note={memberNote}
        onClick={() => {
          void run('member', `Made ${name} a member`, () => setClanRole(userId, 'member'))
        }}
      >
        {isArmed('member') ? `Confirm: make ${name} a member` : 'Make member'}
      </Btn>
      <Btn
        wide
        kind={isArmed('leader') ? 'armed' : undefined}
        disabled={leaderNote !== undefined}
        note={leaderNote}
        onClick={() => {
          void run('leader', `Made ${name} leader`, () => setClanRole(userId, 'leader'))
        }}
      >
        {isArmed('leader')
          ? `Confirm: ${name} becomes leader and you become officer`
          : 'Hand over leadership'}
      </Btn>
      <Btn
        wide
        kind={isArmed('remove') ? 'armed' : 'danger'}
        disabled={removeNote !== undefined}
        note={removeNote}
        onClick={() => {
          void run('remove', `Removed ${name}`, () => kickMember(userId))
        }}
      >
        {isArmed('remove') ? `Confirm: remove ${name} from the clan` : 'Remove'}
      </Btn>
    </div>
  )
}

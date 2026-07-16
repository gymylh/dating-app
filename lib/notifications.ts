import type { MatchSummary } from '@/types/match'

export type NotifSnapshot = {
  matchIds: string[]
  lastMessageAt: Record<string, string>
}

const SENT_MARKER_TTL_MS = 10_000

function snapshotKey(ownUserId: string) {
  return `bambi_notif_seen:${ownUserId}`
}

function sentKey(matchId: string) {
  return `bambi_notif_sent:${matchId}`
}

export function readSnapshot(ownUserId: string): NotifSnapshot | null {
  const raw = localStorage.getItem(snapshotKey(ownUserId))
  if (!raw) return null
  try {
    return JSON.parse(raw) as NotifSnapshot
  } catch {
    return null
  }
}

export function writeSnapshot(ownUserId: string, snapshot: NotifSnapshot) {
  localStorage.setItem(snapshotKey(ownUserId), JSON.stringify(snapshot))
}

export function snapshotFromMatches(matches: MatchSummary[]): NotifSnapshot {
  return {
    matchIds: matches.map((m) => m.matchId),
    lastMessageAt: Object.fromEntries(
      matches.filter((m) => m.lastMessage).map((m) => [m.matchId, m.lastMessage!.createdAt])
    ),
  }
}

export function diffMatches(prev: NotifSnapshot, matches: MatchSummary[]) {
  const newMatches = matches.filter((m) => !prev.matchIds.includes(m.matchId))

  const newMessages = matches.filter((m) => {
    if (!m.lastMessage) return false
    if (!prev.matchIds.includes(m.matchId)) return false
    const storedAt = prev.lastMessageAt[m.matchId]
    return !storedAt || new Date(m.lastMessage.createdAt).getTime() > new Date(storedAt).getTime()
  })

  return { newMatches, newMessages }
}

export function markSentByMe(matchId: string, body: string, createdAt: string) {
  localStorage.setItem(sentKey(matchId), JSON.stringify({ body, createdAt }))
}

export function wasSentByMe(matchId: string, body: string, createdAt: string): boolean {
  const raw = localStorage.getItem(sentKey(matchId))
  if (!raw) return false
  try {
    const marker = JSON.parse(raw) as { body: string; createdAt: string }
    if (marker.body !== body) return false
    return Math.abs(new Date(marker.createdAt).getTime() - new Date(createdAt).getTime()) < SENT_MARKER_TTL_MS
  } catch {
    return false
  }
}

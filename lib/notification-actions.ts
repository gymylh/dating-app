'use server'

import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'

export async function getNotificationFeed(): Promise<{ ownUserId: string; matches: MatchSummary[] } | null> {
  const token = getAuthCookie()
  if (!token) return null

  const [matchesResult, ownResult] = await Promise.all([
    apiFetch<MatchSummary[]>('/matches', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }),
    apiFetch<{ id: string }>('/profiles/me', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }),
  ])

  if (!matchesResult.ok || !ownResult.ok) return null

  return { ownUserId: ownResult.data.id, matches: matchesResult.data }
}

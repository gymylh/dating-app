'use server'

import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'

export async function getOwnUserId(): Promise<string | null> {
  const token = getAuthCookie()
  if (!token) return null

  const result = await apiFetch<{ id: string }>('/profiles/me', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  return result.ok ? result.data.id : null
}

export async function getMatchesSnapshot(): Promise<MatchSummary[] | null> {
  const token = getAuthCookie()
  if (!token) return null

  const result = await apiFetch<MatchSummary[]>('/matches', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  return result.ok ? result.data : null
}

'use server'

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { QueueFilters, SwipeResult } from '@/types/discovery'
import type { Profile } from '@/types/profile'

export async function fetchQueue(filters: QueueFilters): Promise<Profile[]> {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const params = new URLSearchParams()
  if (filters.minAge !== undefined) params.set('minAge', String(filters.minAge))
  if (filters.maxAge !== undefined) params.set('maxAge', String(filters.maxAge))
  if (filters.maxDistanceKm !== undefined) params.set('maxDistanceKm', String(filters.maxDistanceKm))

  const result = await apiFetch<Profile[]>(`/discovery/queue?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  return result.ok ? result.data : []
}

export async function swipe(targetUserId: string, liked: boolean): Promise<SwipeResult> {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch<SwipeResult>('/discovery/swipe', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetUserId, liked }),
  })

  return result.ok ? result.data : { matched: false }
}

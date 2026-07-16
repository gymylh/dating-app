'use server'

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'

export async function unmatch(matchId: string): Promise<{ error: string | null }> {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch(`/matches/${matchId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  })

  return result.ok ? { error: null } : { error: result.error }
}

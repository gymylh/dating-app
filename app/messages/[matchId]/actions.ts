'use server'

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { Message } from '@/types/message'

export async function listMessages(
  matchId: string,
  cursor?: { before?: string; after?: string }
): Promise<{ messages: Message[]; gone: boolean }> {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const params = new URLSearchParams()
  if (cursor?.before) params.set('before', cursor.before)
  if (cursor?.after) params.set('after', cursor.after)
  const query = params.toString()

  const result = await apiFetch<Message[]>(`/matches/${matchId}/messages${query ? `?${query}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  if (result.ok) {
    return { messages: result.data, gone: false }
  }
  return { messages: [], gone: result.status === 404 }
}

export async function sendMessage(
  matchId: string,
  body: string
): Promise<{ message: Message | null; error: string | null; gone: boolean }> {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch<Message>(`/matches/${matchId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ body }),
  })

  if (result.ok) {
    return { message: result.data, error: null, gone: false }
  }
  return { message: null, error: result.error, gone: result.status === 404 }
}

import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { Profile } from '@/types/profile'
import { fetchQueue } from './actions'
import { SwipeDeck } from './SwipeDeck'

export default async function DiscoverPage() {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const ownResult = await apiFetch<Profile>('/profiles/me', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })
  if (!ownResult.ok) {
    redirect('/login')
  }

  const initialQueue = await fetchQueue({})

  return <SwipeDeck ownCity={ownResult.data.city} initialQueue={initialQueue} />
}

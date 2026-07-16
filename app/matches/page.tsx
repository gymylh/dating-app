import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'
import { MatchList } from './MatchList'

export default async function MatchesPage() {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch<MatchSummary[]>('/matches', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  return (
    <main>
      <nav className="page-nav">
        <a href="/profile">My profile</a> · <a href="/discover">Discover</a> · <a href="/messages">Messages</a>
      </nav>
      <MatchList initialMatches={result.ok ? result.data : []} />
    </main>
  )
}

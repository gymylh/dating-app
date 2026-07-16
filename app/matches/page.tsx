import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'
import { MatchList } from './MatchList'
import { AppShell } from '@/components/shared/AppShell'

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
    <AppShell>
      <MatchList initialMatches={result.ok ? result.data : []} />
    </AppShell>
  )
}

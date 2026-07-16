import { redirect } from 'next/navigation'
import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'
import type { Message } from '@/types/message'
import type { Profile } from '@/types/profile'
import { ThreadView } from './ThreadView'
import { AppShell } from '@/components/shared/AppShell'
import { EmptyState } from '@/components/shared/EmptyState'

export default async function ThreadPage({ params }: { params: { matchId: string } }) {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const [matchesResult, messagesResult, ownResult] = await Promise.all([
    apiFetch<MatchSummary[]>('/matches', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }),
    apiFetch<Message[]>(`/matches/${params.matchId}/messages`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }),
    apiFetch<Profile>('/profiles/me', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }),
  ])

  const match = matchesResult.ok ? matchesResult.data.find((m) => m.matchId === params.matchId) : undefined

  if (!match || !messagesResult.ok || !ownResult.ok) {
    return (
      <AppShell withNav={false} withHeader={false}>
        <EmptyState
          icon={MessageCircle}
          message="This conversation is no longer available."
          action={
            <Link href="/messages" className="text-sm font-medium text-brand">
              Back to messages
            </Link>
          }
        />
      </AppShell>
    )
  }

  return (
    <ThreadView
      matchId={params.matchId}
      ownUserId={ownResult.data.id}
      otherUserId={match.userId}
      otherUserName={match.name}
      otherUserPhotoPath={match.photoPath}
      initialMessages={messagesResult.data}
    />
  )
}

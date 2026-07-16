import { redirect } from 'next/navigation'
import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'
import { AppShell } from '@/components/shared/AppShell'
import { EmptyState } from '@/components/shared/EmptyState'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'

export default async function MessagesPage() {
  const token = getAuthCookie()
  if (!token) {
    redirect('/login')
  }

  const result = await apiFetch<MatchSummary[]>('/matches', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })

  const matches = result.ok ? result.data : []
  const sorted = [...matches].sort((a, b) => {
    const aTime = new Date(a.lastMessage?.createdAt ?? a.matchedAt).getTime()
    const bTime = new Date(b.lastMessage?.createdAt ?? b.matchedAt).getTime()
    return bTime - aTime
  })

  return (
    <AppShell>
      {sorted.length === 0 ? (
        <EmptyState icon={MessageCircle} message="No matches yet. Go swipe on the Discover page!" />
      ) : (
        <div className="flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
          {sorted.map((match) => (
            <Link
              key={match.matchId}
              href={`/messages/${match.matchId}`}
              className="flex items-center gap-3 py-3 transition-colors hover:bg-gray-50 dark:hover:bg-gray-900"
            >
              <Avatar className="h-12 w-12">
                <AvatarImage
                  src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${match.userId}`}
                  alt={`${match.name}'s profile photo`}
                />
                <AvatarFallback>{match.name.charAt(0)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100">{match.name}</h2>
                <p className="truncate text-sm text-gray-500 dark:text-gray-400">
                  {match.lastMessage ? match.lastMessage.body : 'Say hello!'}
                </p>
              </div>
              <span className="shrink-0 text-xs text-gray-400 dark:text-gray-600">
                {new Date(match.lastMessage?.createdAt ?? match.matchedAt).toLocaleDateString()}
              </span>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  )
}

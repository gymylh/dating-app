import { redirect } from 'next/navigation'
import { apiFetch } from '@/lib/api'
import { getAuthCookie } from '@/lib/auth-cookie'
import type { MatchSummary } from '@/types/match'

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
    <main className="messages-page">
      <nav className="page-nav">
        <a href="/profile">My profile</a> · <a href="/discover">Discover</a> · <a href="/matches">Matches</a>
      </nav>
      {sorted.length === 0 ? (
        <p className="empty-state">No matches yet. Go swipe on the Discover page!</p>
      ) : (
        sorted.map((match) => (
          <a className="message-row" href={`/messages/${match.matchId}`} key={match.matchId}>
            {match.photoPath && (
              <img
                src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${match.userId}`}
                alt={`${match.name}'s profile photo`}
              />
            )}
            <div className="message-row-info">
              <h2>{match.name}</h2>
              <p>{match.lastMessage ? match.lastMessage.body : 'Say hello!'}</p>
            </div>
            <span className="message-row-time">
              {new Date(match.lastMessage?.createdAt ?? match.matchedAt).toLocaleDateString()}
            </span>
          </a>
        ))
      )}
    </main>
  )
}

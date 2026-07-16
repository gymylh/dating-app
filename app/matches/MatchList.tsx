'use client'

import { useState } from 'react'
import type { MatchSummary } from '@/types/match'
import { unmatch } from './actions'

export function MatchList({ initialMatches }: { initialMatches: MatchSummary[] }) {
  const [matches, setMatches] = useState(initialMatches)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleUnmatch(matchId: string) {
    const result = await unmatch(matchId)
    if (result.error) {
      setError(result.error)
      return
    }
    setMatches((current) => current.filter((m) => m.matchId !== matchId))
    setConfirmingId(null)
  }

  if (matches.length === 0) {
    return <p className="empty-state">No matches yet. Go swipe on the Discover page!</p>
  }

  return (
    <div className="matches-page">
      {error && <p className="form-error">{error}</p>}
      {matches.map((match) => (
        <div className="match-card" key={match.matchId}>
          {match.photoPath && (
            <img
              src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${match.userId}`}
              alt={`${match.name}'s profile photo`}
            />
          )}
          <h2>
            {match.name}
            {match.age !== null ? `, ${match.age}` : ''}
          </h2>
          <p>Matched {new Date(match.matchedAt).toLocaleDateString()}</p>
          <a href={`/messages/${match.matchId}`}>Message</a>
          {confirmingId === match.matchId ? (
            <div className="unmatch-confirm">
              <p>Unmatch {match.name}?</p>
              <button onClick={() => handleUnmatch(match.matchId)}>Yes, unmatch</button>
              <button onClick={() => setConfirmingId(null)}>Cancel</button>
            </div>
          ) : (
            <button onClick={() => setConfirmingId(match.matchId)}>Unmatch</button>
          )}
        </div>
      ))}
    </div>
  )
}

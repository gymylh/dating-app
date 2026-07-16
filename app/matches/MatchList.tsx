'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Heart, MessageCircle } from 'lucide-react'
import type { MatchSummary } from '@/types/match'
import { unmatch } from './actions'
import { EmptyState } from '@/components/shared/EmptyState'
import { ProfilePhoto } from '@/components/shared/ProfilePhoto'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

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
    return <EmptyState icon={Heart} message="No matches yet. Go swipe on the Discover page!" />
  }

  return (
    <div>
      {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">{error}</p>}
      <div className="flex flex-col gap-4">
        {matches.map((match) => (
          <Card key={match.matchId} className="flex flex-col items-center gap-2 p-4 text-center">
            <ProfilePhoto
              src={match.photoPath ? `${process.env.NEXT_PUBLIC_API_URL}/photos/${match.userId}` : null}
              alt={`${match.name}'s profile photo`}
              className="h-32 w-full rounded-xl"
            />
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {match.name}
              {match.age !== null ? `, ${match.age}` : ''}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">Matched {new Date(match.matchedAt).toLocaleDateString()}</p>
            <div className="mt-2 flex w-full gap-2">
              <Link
                href={`/messages/${match.matchId}`}
                className="flex flex-1 items-center justify-center gap-1 rounded-full bg-gray-100 py-2 text-xs font-medium text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
              >
                <MessageCircle className="h-4 w-4" /> Message
              </Link>
              {confirmingId === match.matchId ? (
                <div className="flex flex-1 flex-col gap-1">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Unmatch {match.name}?</p>
                  <div className="flex gap-1">
                    <Button size="sm" variant="danger" className="flex-1" onClick={() => handleUnmatch(match.matchId)}>
                      Yes
                    </Button>
                    <Button size="sm" variant="ghost" className="flex-1" onClick={() => setConfirmingId(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setConfirmingId(match.matchId)}
                >
                  Unmatch
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

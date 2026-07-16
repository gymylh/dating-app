'use client'

import { useRef, useState } from 'react'
import type { QueueFilters } from '@/types/discovery'
import type { Profile } from '@/types/profile'
import { fetchQueue, swipe } from './actions'

const REFILL_THRESHOLD = 5

export function SwipeDeck({ ownCity, initialQueue }: { ownCity: string | null; initialQueue: Profile[] }) {
  const [queue, setQueue] = useState(initialQueue)
  const [minAge, setMinAge] = useState('')
  const [maxAge, setMaxAge] = useState('')
  const [maxDistanceKm, setMaxDistanceKm] = useState('')
  const [matchName, setMatchName] = useState<string | null>(null)
  const [isApplying, setIsApplying] = useState(false)
  const requestIdRef = useRef(0)

  function currentFilters(): QueueFilters {
    return {
      minAge: minAge ? Number(minAge) : undefined,
      maxAge: maxAge ? Number(maxAge) : undefined,
      maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : undefined,
    }
  }

  async function applyFilters() {
    setIsApplying(true)
    const requestId = ++requestIdRef.current
    const next = await fetchQueue(currentFilters())
    if (requestIdRef.current === requestId) {
      setQueue(next)
    }
    setIsApplying(false)
  }

  async function handleSwipe(target: Profile, liked: boolean) {
    const remaining = queue.filter((p) => p.id !== target.id)
    setQueue(remaining)

    const result = await swipe(target.id, liked)
    if (result.matched) {
      setMatchName(target.name)
    }

    if (remaining.length < REFILL_THRESHOLD) {
      const requestId = requestIdRef.current
      const more = await fetchQueue(currentFilters())
      if (requestIdRef.current === requestId) {
        setQueue((current) => {
          const currentIds = new Set(current.map((p) => p.id))
          return [...current, ...more.filter((p) => !currentIds.has(p.id))]
        })
      }
    }
  }

  const top = queue[0]

  return (
    <main className="discover-page">
      <nav className="page-nav">
        <a href="/profile">My profile</a> · <a href="/matches">Matches</a>
      </nav>

      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault()
          applyFilters()
        }}
      >
        <label>
          Min age
          <input type="number" min={18} value={minAge} onChange={(e) => setMinAge(e.target.value)} />
        </label>
        <label>
          Max age
          <input type="number" min={18} value={maxAge} onChange={(e) => setMaxAge(e.target.value)} />
        </label>
        <label>
          Max distance (km)
          <input
            type="number"
            min={1}
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(e.target.value)}
            disabled={!ownCity}
          />
        </label>
        <button type="submit" disabled={isApplying}>
          Apply filters
        </button>
      </form>
      {!ownCity && <p className="filters-hint">Set your city in your profile to filter by distance.</p>}

      {top ? (
        <div className="swipe-card">
          {top.photoPath && (
            <img src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${top.id}`} alt={`${top.name}'s profile photo`} />
          )}
          <h2>
            {top.name}, {top.age}
          </h2>
          <p>{top.bio}</p>
          <div className="swipe-actions">
            <button onClick={() => handleSwipe(top, false)}>Skip</button>
            <button onClick={() => handleSwipe(top, true)}>Like</button>
          </div>
        </div>
      ) : (
        <p className="empty-state">No more profiles. Try loosening your filters.</p>
      )}

      {matchName && (
        <div className="match-modal">
          <div className="match-modal-content">
            <h2>It&apos;s a match!</h2>
            <p>You and {matchName} liked each other.</p>
            <button onClick={() => setMatchName(null)}>Keep swiping</button>
          </div>
        </div>
      )}
    </main>
  )
}

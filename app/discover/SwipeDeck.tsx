'use client'

import { useRef, useState } from 'react'
import { Search } from 'lucide-react'
import type { QueueFilters } from '@/types/discovery'
import type { Profile } from '@/types/profile'
import { fetchQueue, swipe } from './actions'
import { SwipeCard } from './SwipeCard'
import { AppShell } from '@/components/shared/AppShell'
import { EmptyState } from '@/components/shared/EmptyState'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'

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
    <AppShell>
      <form
        className="flex flex-wrap items-end justify-center gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          applyFilters()
        }}
      >
        <label className="flex flex-col gap-1 text-xs font-medium text-gray-600 dark:text-gray-400">
          Min age
          <Input
            type="number"
            min={18}
            value={minAge}
            onChange={(e) => setMinAge(e.target.value)}
            className="h-9 w-20"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-gray-600 dark:text-gray-400">
          Max age
          <Input
            type="number"
            min={18}
            value={maxAge}
            onChange={(e) => setMaxAge(e.target.value)}
            className="h-9 w-20"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-gray-600 dark:text-gray-400">
          Max distance (km)
          <Input
            type="number"
            min={1}
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(e.target.value)}
            disabled={!ownCity}
            className="h-9 w-24"
          />
        </label>
        <Button type="submit" size="icon" disabled={isApplying} aria-label="Apply filters">
          <Search className="h-4 w-4" />
        </Button>
      </form>
      {!ownCity && (
        <p className="mt-2 text-center text-xs text-gray-400 dark:text-gray-600">Set your city in your profile to filter by distance.</p>
      )}

      <div className="mt-6">
        {top ? (
          <SwipeCard profile={top} onSwipe={(liked) => handleSwipe(top, liked)} />
        ) : (
          <EmptyState icon={Search} message="No more profiles. Try loosening your filters." />
        )}
      </div>

      <Dialog open={matchName !== null} onOpenChange={(open) => !open && setMatchName(null)}>
        <DialogContent>
          <div className="rounded-2xl bg-gradient-to-br from-brand-from to-brand-to p-6 text-center text-white">
            <h2 className="text-2xl font-bold">It&apos;s a match!</h2>
            <p className="mt-2 text-white/90">You and {matchName} liked each other.</p>
          </div>
          <Button className="mt-4 w-full" onClick={() => setMatchName(null)}>
            Keep swiping
          </Button>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}

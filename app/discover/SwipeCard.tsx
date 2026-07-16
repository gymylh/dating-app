'use client'

import { useRef, useState } from 'react'
import { Heart, X } from 'lucide-react'
import type { Profile } from '@/types/profile'
import { ProfilePhoto } from '@/components/shared/ProfilePhoto'
import { Button } from '@/components/ui/button'

const SWIPE_THRESHOLD_PX = 100

export function SwipeCard({ profile, onSwipe }: { profile: Profile; onSwipe: (liked: boolean) => void }) {
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startX = useRef(0)

  function handlePointerDown(e: React.PointerEvent) {
    setDragging(true)
    startX.current = e.clientX
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!dragging) return
    setDragX(e.clientX - startX.current)
  }

  function handlePointerUp(e: React.PointerEvent) {
    if (!dragging) return
    setDragging(false)
    if (dragX > SWIPE_THRESHOLD_PX) {
      onSwipe(true)
    } else if (dragX < -SWIPE_THRESHOLD_PX) {
      onSwipe(false)
    }
    setDragX(0)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const rotation = dragX / 10

  return (
    <div
      className="touch-none select-none overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-soft dark:border-gray-800 dark:bg-gray-900"
      style={{
        transform: `translateX(${dragX}px) rotate(${rotation}deg)`,
        transition: dragging ? 'none' : 'transform 0.2s',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      <ProfilePhoto
        src={profile.photoPath ? `${process.env.NEXT_PUBLIC_API_URL}/photos/${profile.id}` : null}
        alt={`${profile.name}'s profile photo`}
        className="h-80 w-full"
      />
      <div className="p-5">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
          {profile.name}, {profile.age}
        </h2>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{profile.bio}</p>
        <div className="mt-4 flex justify-center gap-4">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="border-red-300 text-red-500 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
            onClick={() => onSwipe(false)}
            aria-label="Skip"
          >
            <X className="h-5 w-5" />
          </Button>
          <Button type="button" size="icon" onClick={() => onSwipe(true)} aria-label="Like">
            <Heart className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  )
}

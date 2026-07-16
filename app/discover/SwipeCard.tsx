'use client'

import { useRef, useState } from 'react'
import type { Profile } from '@/types/profile'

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
      className="swipe-card"
      style={{
        transform: `translateX(${dragX}px) rotate(${rotation}deg)`,
        transition: dragging ? 'none' : 'transform 0.2s',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {profile.photoPath && (
        <img src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${profile.id}`} alt={`${profile.name}'s profile photo`} />
      )}
      <h2>
        {profile.name}, {profile.age}
      </h2>
      <p>{profile.bio}</p>
      <div className="swipe-actions">
        <button onClick={() => onSwipe(false)}>Skip</button>
        <button onClick={() => onSwipe(true)}>Like</button>
      </div>
    </div>
  )
}

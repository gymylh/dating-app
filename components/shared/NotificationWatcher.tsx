'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { Heart, MessageCircle } from 'lucide-react'
import { getOwnUserId, getMatchesSnapshot } from '@/lib/notification-actions'
import { readSnapshot, writeSnapshot, snapshotFromMatches, diffMatches, wasSentByMe } from '@/lib/notifications'
import { useToast } from './ToastProvider'

const POLL_INTERVAL_MS = 5000

export function NotificationWatcher() {
  const pathname = usePathname()
  const pathnameRef = useRef(pathname)
  const ownUserIdRef = useRef<string | null>(null)
  const { push } = useToast()

  useEffect(() => {
    pathnameRef.current = pathname
  }, [pathname])

  useEffect(() => {
    let cancelled = false

    getOwnUserId().then((id) => {
      if (!cancelled) ownUserIdRef.current = id
    })

    const interval = setInterval(async () => {
      let ownUserId = ownUserIdRef.current
      if (!ownUserId) {
        ownUserId = await getOwnUserId()
        if (!ownUserId) return
        ownUserIdRef.current = ownUserId
      }

      const matches = await getMatchesSnapshot()
      if (!matches) return

      const prev = readSnapshot(ownUserId)
      if (!prev) {
        writeSnapshot(ownUserId, snapshotFromMatches(matches))
        return
      }

      const { newMatches, newMessages } = diffMatches(prev, matches)

      newMatches.forEach((match) => {
        push({
          icon: Heart,
          title: `You matched with ${match.name}!`,
          href: '/matches',
        })
      })

      newMessages
        .filter((match) => pathnameRef.current !== `/messages/${match.matchId}`)
        .filter((match) => !wasSentByMe(match.matchId, match.lastMessage!.body, match.lastMessage!.createdAt))
        .forEach((match) => {
          push({
            icon: MessageCircle,
            title: match.name,
            description: match.lastMessage!.body,
            href: `/messages/${match.matchId}`,
          })
        })

      writeSnapshot(ownUserId, snapshotFromMatches(matches))
    }, POLL_INTERVAL_MS)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  return null
}

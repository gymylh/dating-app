'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { Heart, MessageCircle } from 'lucide-react'
import { getNotificationFeed } from '@/lib/notification-actions'
import { readSnapshot, writeSnapshot, snapshotFromMatches, diffMatches, wasSentByMe } from '@/lib/notifications'
import { useToast } from './ToastProvider'

const POLL_INTERVAL_MS = 5000

export function NotificationWatcher() {
  const pathname = usePathname()
  const pathnameRef = useRef(pathname)
  const { push } = useToast()

  useEffect(() => {
    pathnameRef.current = pathname
  }, [pathname])

  useEffect(() => {
    const interval = setInterval(async () => {
      const feed = await getNotificationFeed()
      if (!feed) return

      const prev = readSnapshot(feed.ownUserId)
      if (!prev) {
        writeSnapshot(feed.ownUserId, snapshotFromMatches(feed.matches))
        return
      }

      const { newMatches, newMessages } = diffMatches(prev, feed.matches)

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

      writeSnapshot(feed.ownUserId, snapshotFromMatches(feed.matches))
    }, POLL_INTERVAL_MS)

    return () => clearInterval(interval)
  }, [])

  return null
}

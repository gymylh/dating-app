'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, MessageCircle, Send } from 'lucide-react'
import type { Message } from '@/types/message'
import { listMessages, sendMessage } from './actions'
import { AppShell } from '@/components/shared/AppShell'
import { EmptyState } from '@/components/shared/EmptyState'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { markSentByMe } from '@/lib/notifications'

const POLL_INTERVAL_MS = 3000
const PAGE_SIZE = 20

export function ThreadView({
  matchId,
  ownUserId,
  otherUserId,
  otherUserName,
  otherUserPhotoPath,
  initialMessages,
}: {
  matchId: string
  ownUserId: string
  otherUserId: string
  otherUserName: string
  otherUserPhotoPath: string | null
  initialMessages: Message[]
}) {
  const [messages, setMessages] = useState(initialMessages)
  const [hasMoreOlder, setHasMoreOlder] = useState(initialMessages.length === PAGE_SIZE)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isGone, setIsGone] = useState(false)
  const lastIdRef = useRef<string | undefined>(initialMessages[initialMessages.length - 1]?.id)
  const bottomRef = useRef<HTMLDivElement>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval>>()

  useEffect(() => {
    bottomRef.current?.scrollIntoView()
  }, [])

  useEffect(() => {
    lastIdRef.current = messages[messages.length - 1]?.id
  }, [messages])

  useEffect(() => {
    intervalRef.current = setInterval(async () => {
      const result = await listMessages(matchId, lastIdRef.current ? { after: lastIdRef.current } : undefined)
      if (result.gone) {
        setIsGone(true)
        clearInterval(intervalRef.current)
        return
      }
      if (result.messages.length > 0) {
        setMessages((current) => [...current, ...result.messages])
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
      }
    }, POLL_INTERVAL_MS)
    return () => clearInterval(intervalRef.current)
  }, [matchId])

  async function handleLoadOlder() {
    const firstId = messages[0]?.id
    if (!firstId) return
    setLoadingOlder(true)
    const result = await listMessages(matchId, { before: firstId })
    if (result.gone) {
      setIsGone(true)
      setLoadingOlder(false)
      return
    }
    setMessages((current) => [...result.messages, ...current])
    setHasMoreOlder(result.messages.length === PAGE_SIZE)
    setLoadingOlder(false)
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed || sending) return

    setSending(true)
    const result = await sendMessage(matchId, trimmed)
    setSending(false)

    if (result.gone) {
      setIsGone(true)
      return
    }

    if (!result.message) {
      setError(result.error ?? 'Something went wrong. Please try again.')
      return
    }

    setMessages((current) => [...current, result.message as Message])
    markSentByMe(matchId, result.message.body, result.message.createdAt)
    setInput('')
    setError(null)
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  if (isGone) {
    return (
      <AppShell withNav={false} withHeader={false}>
        <EmptyState
          icon={MessageCircle}
          message="This conversation is no longer available."
          action={
            <Link href="/messages" className="text-sm font-medium text-brand">
              Back to messages
            </Link>
          }
        />
      </AppShell>
    )
  }

  return (
    <AppShell withNav={false} withHeader={false}>
      <div className="flex items-center gap-3 border-b border-gray-100 pb-3 dark:border-gray-800">
        <Link href="/messages" aria-label="Back to messages" className="text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Avatar className="h-10 w-10">
          {otherUserPhotoPath && (
            <AvatarImage
              src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${otherUserId}`}
              alt={`${otherUserName}'s profile photo`}
            />
          )}
          <AvatarFallback>{otherUserName.charAt(0)}</AvatarFallback>
        </Avatar>
        <h1 className="text-base font-semibold text-gray-900 dark:text-gray-100">{otherUserName}</h1>
      </div>

      <div className="flex flex-1 flex-col gap-2 overflow-y-auto py-4">
        {hasMoreOlder && (
          <Button variant="ghost" size="sm" onClick={handleLoadOlder} disabled={loadingOlder} className="mx-auto">
            {loadingOlder ? 'Loading…' : 'Load older messages'}
          </Button>
        )}
        {messages.length === 0 && (
          <p className="py-8 text-center text-sm text-gray-400 dark:text-gray-600">No messages yet. Say hello!</p>
        )}
        {messages.map((message) => (
          <p
            key={message.id}
            className={cn(
              'max-w-[75%] rounded-2xl px-4 py-2 text-sm',
              message.senderId === ownUserId
                ? 'self-end rounded-br-md bg-gradient-to-r from-brand-from to-brand-to text-white'
                : 'self-start rounded-bl-md bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100'
            )}
          >
            {message.body}
          </p>
        ))}
        <div ref={bottomRef} />
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400">{error}</p>}

      <form onSubmit={handleSend} className="flex gap-2 border-t border-gray-100 pt-3 dark:border-gray-800">
        <Input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message"
          className="flex-1"
        />
        <Button type="submit" size="icon" disabled={sending || !input.trim()} aria-label="Send">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </AppShell>
  )
}

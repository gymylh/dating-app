'use client'

import { useEffect, useRef, useState } from 'react'
import type { Message } from '@/types/message'
import { listMessages, sendMessage } from './actions'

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
    setInput('')
    setError(null)
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  if (isGone) {
    return (
      <main className="message-thread">
        <p className="empty-state">This conversation is no longer available.</p>
        <a href="/messages">Back to messages</a>
      </main>
    )
  }

  return (
    <main className="message-thread">
      <nav className="page-nav">
        <a href="/messages">Back to messages</a>
      </nav>
      <div className="thread-header">
        {otherUserPhotoPath && (
          <img
            src={`${process.env.NEXT_PUBLIC_API_URL}/photos/${otherUserId}`}
            alt={`${otherUserName}'s profile photo`}
          />
        )}
        <h1>{otherUserName}</h1>
      </div>

      <div className="message-list">
        {hasMoreOlder && (
          <button onClick={handleLoadOlder} disabled={loadingOlder}>
            {loadingOlder ? 'Loading…' : 'Load older messages'}
          </button>
        )}
        {messages.length === 0 && <p className="empty-state">No messages yet. Say hello!</p>}
        {messages.map((message) => (
          <p
            key={message.id}
            className={message.senderId === ownUserId ? 'message-bubble message-bubble-self' : 'message-bubble'}
          >
            {message.body}
          </p>
        ))}
        <div ref={bottomRef} />
      </div>

      {error && <p className="form-error">{error}</p>}

      <form className="message-composer" onSubmit={handleSend}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message"
        />
        <button type="submit" disabled={sending || !input.trim()}>
          Send
        </button>
      </form>
    </main>
  )
}

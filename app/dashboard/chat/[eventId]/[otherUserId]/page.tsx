'use client'

import { useCallback, useEffect, useState, useRef } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { getClientUser } from '@/lib/auth'
import type { MessageView } from '@/lib/client-types'

export default function ChatPage() {
  const { eventId, otherUserId } = useParams()
  const [messages, setMessages] = useState<MessageView[]>([])
  const [content, setContent] = useState('')
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    getClientUser().then(user => {
      if (user) setCurrentUserId(user.userId)
    })
  }, [])

  const fetchMessages = useCallback(async () => {
    if (!currentUserId || !eventId || !otherUserId) return
    try {
      const res = await fetch(`/api/messages/${eventId}/${otherUserId}?currentUserId=${currentUserId}`)
      if (!res.ok) throw new Error(await res.text())
      const data = await res.json()
      if (data.data) {
        setMessages(data.data)
        if (data.data.some((message: { receiverId: string; read: boolean }) => message.receiverId === currentUserId && !message.read)) {
          await fetch(`/api/messages/${eventId}/${otherUserId}`, { method: 'PATCH' })
          window.dispatchEvent(new Event('ph-auth-change'))
        }
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not load messages')
    }
  }, [currentUserId, eventId, otherUserId])

  // Initial fetch and polling
  useEffect(() => {
    const timeout = setTimeout(fetchMessages, 0)
    const interval = setInterval(fetchMessages, 3000)
    return () => { clearTimeout(timeout); clearInterval(interval) }
  }, [fetchMessages])

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim() || !currentUserId || sending) return
    setSending(true); setActionError('')
    try {
      const res = await fetch('/api/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId, receiverId: otherUserId, content })
      })
      if (!res.ok) throw new Error(await res.text())
      setContent('')
      await fetchMessages()
    } catch (error) { setActionError((error as Error).message) }
    finally { setSending(false) }
  }

  return (
    <div className="min-h-screen flex flex-col items-center px-4 py-6">
      <div className="w-full max-w-3xl bg-[var(--surface)] rounded-lg shadow-lg flex flex-col h-[80vh]">
        
        {/* Header */}
        <div className="p-4 border-b border-[var(--border-color-soft)] bg-[var(--surface-alt)] flex items-center justify-between rounded-t-lg">
          <h1 className="text-xl font-semibold">Chat</h1>
          <Link
            href="/dashboard/chat"
            className="text-[var(--foreground)] font-medium"
          >
            &larr; Back
          </Link>
        </div>

        {/* Messages List */}
        {actionError && <p role="alert" className="p-3 text-[var(--ph-magenta-text)]">{actionError}</p>}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <p className="text-center text-[var(--text-muted)] mt-10">No messages yet. Start the conversation!</p>
          ) : (
            messages.map(msg => {
              const isMine = msg.senderId === currentUserId
              return (
                <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                  <div className={`max-w-[70%] px-4 py-2 rounded-lg ${isMine ? 'bg-[var(--ph-blue)] text-[var(--ph-ink)] rounded-br-none' : 'bg-[var(--surface-alt)] text-[var(--foreground)] rounded-bl-none'}`}>
                    <p className="text-sm">{msg.content}</p>
                  </div>
                  <span className="text-xs text-[var(--text-muted)] mt-1">
                    {new Date(msg.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                  </span>
                </div>
              )
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Form */}
        <form onSubmit={handleSend} className="p-4 border-t border-[var(--border-color-soft)] bg-[var(--surface-alt)] flex gap-2 rounded-b-lg">
          <label htmlFor="message-content" className="sr-only">Message</label>
          <input
            id="message-content"
            name="message"
            type="text"
            className="ph-input min-w-0 flex-1 focus:ring-2 focus:ring-blue-500"
            placeholder="Type a message…"
            value={content}
            onChange={e => setContent(e.target.value)}
          />
          <button 
            type="submit" 
            disabled={sending || !content.trim()}
            className="bg-[var(--ph-blue)] text-[var(--ph-ink)] px-6 py-2 rounded font-medium hover:brightness-95 transition-colors"
          >
            {sending ? 'Sending…' : 'Send'}
          </button>
        </form>

      </div>
    </div>
  )
}

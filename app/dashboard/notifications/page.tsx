'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { Notification } from '@/lib/local-store'

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    fetch('/api/notifications').then(async response => { if (!response.ok) throw new Error(await response.text()); return response.json() })
      .then(result => setItems(result.data)).catch(error => setError(error.message)).finally(() => setLoading(false))
  }, [])
  async function markRead() {
    const response = await fetch('/api/notifications', { method: 'PATCH' })
    if (!response.ok) return setError(await response.text())
    setItems(previous => previous.map(item => ({ ...item, readAt: item.readAt || new Date().toISOString() })))
    window.dispatchEvent(new Event('ph-auth-change'))
  }
  return <main className="mx-auto max-w-2xl px-4 py-8">
    <div className="flex items-center justify-between gap-4"><h1 className="text-2xl font-bold">Notifications</h1>{items.some(item => !item.readAt) && <button className="ph-btn ph-btn-secondary" onClick={markRead}>Mark all read</button>}</div>
    {error && <p role="alert" className="mt-4 text-[var(--ph-magenta-text)]">{error}</p>}
    {loading ? <p className="mt-6">Loading notifications...</p> : items.length ? <ul className="mt-6 space-y-3">{items.map(item => <li key={item.id} className="ph-card p-4"><Link href={item.href} className="font-bold underline">{item.title}</Link><p className="mt-1 text-sm">{item.content}</p><p className="mt-2 text-xs text-[var(--text-muted)]">{new Date(item.createdAt).toLocaleString('en-PH')}{!item.readAt && ' · New'}</p></li>)}</ul> : <p className="mt-6">No notifications yet.</p>}
  </main>
}

'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getClientUser } from '@/lib/auth'
import type { Event } from '@/lib/local-store'
import { eventDays, isTodayOrLaterInManila } from '@/lib/event-time'
import type { VendorApplication } from '@/lib/client-types'

const needs = ['Electricity', 'Table', 'Tent', 'Water', 'Extra space', 'Vehicle access']
const categories = ['Thrift', 'Food', 'Handmade', 'Accessories', 'Plants', 'Art', 'Vintage', 'Other']

export default function EventApplicationForm({ event, applicationsOpen, availableBooths }: { event: Event; applicationsOpen: boolean; availableBooths: number }) {
  const [role, setRole] = useState<'VENDOR' | 'ORGANIZER' | null>(null)
  const [userId, setUserId] = useState('')
  const [existing, setExisting] = useState<VendorApplication | null>(null)
  const [profileReady, setProfileReady] = useState(true)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [products, setProducts] = useState('')
  const [category, setCategory] = useState('')
  const [setupNeeds, setSetupNeeds] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [document, setDocument] = useState<File | null>(null)
  const [dates, setDates] = useState<string[]>(eventDays(event).filter(date => isTodayOrLaterInManila(date)))
  const [accepted, setAccepted] = useState(false)

  useEffect(() => {
    getClientUser().then(async user => {
      if (!user) return
      setRole(user.role as 'VENDOR' | 'ORGANIZER')
      setUserId(user.userId)
      if (user.role !== 'VENDOR') return
      const [applications, profile] = await Promise.all([
        fetch(`/api/applications/user/${user.userId}?all=1`).then(res => res.ok ? res.json() : null),
        fetch(`/api/vendor-profile?userId=${user.userId}`).then(res => res.ok ? res.json() : null),
      ])
      setExisting((applications?.data || []).find((item: VendorApplication) => item.eventId === event.id) || null)
      setProfileReady(Boolean(profile?.data?.shopName && profile?.data?.products))
    }).catch(err => setError(err.message)).finally(() => setLoading(false))
  }, [event.id])

  async function apply(submitEvent: React.FormEvent) {
    submitEvent.preventDefault()
    setBusy(true); setError('')
    try {
      const form = new FormData()
      form.set('eventId', event.id)
      form.set('plannedProducts', products)
      form.set('category', category)
      form.set('setupNotes', notes)
      form.set('rulesAccepted', String(accepted))
      setupNeeds.forEach(item => form.append('setupNeeds', item))
      dates.forEach(date => form.append('dates', date))
      if (document) form.set('document', document)
      const res = await fetch('/api/applications/apply', { method: 'POST', body: form })
      if (!res.ok) throw new Error(await res.text())
      const result = await res.json()
      setExisting(result)
    } catch (err) { setError((err as Error).message) }
    finally { setBusy(false) }
  }

  if (loading) return <p>Checking application...</p>
  if (!role) return <div className="ph-card p-5"><h2 className="text-lg font-bold">Apply for a booth</h2><p className="my-3 text-sm">Sign in as a vendor to apply.</p><Link href={`/login?next=${encodeURIComponent(`/events/${event.id}`)}`} className="ph-btn ph-btn-primary">Sign in</Link></div>
  if (role !== 'VENDOR') return null
  if (existing) return <div className="ph-card p-5"><h2 className="text-lg font-bold">Your application</h2><p className="mt-2">Status: <strong>{existing.status}</strong></p>{existing.decisionNote && <p className="mt-2 text-sm">Organizer note: {existing.decisionNote}</p>}<Link href="/dashboard/vendor" className="mt-3 inline-block underline">View application dashboard</Link></div>
  if (!applicationsOpen) return <div className="ph-card p-5"><h2 className="text-lg font-bold">Applications closed</h2><p className="mt-2 text-sm">The application deadline has passed.</p></div>
  if (!profileReady) return <div className="ph-card p-5"><h2 className="text-lg font-bold">Complete your vendor profile</h2><p className="mt-2 text-sm">Add your shop name and products so the organizer can review your application.</p><Link href={`/dashboard/vendor/profile?next=${encodeURIComponent(`/events/${event.id}`)}`} className="ph-btn ph-btn-primary mt-3">Edit profile</Link></div>
  return <form onSubmit={apply} className="ph-card space-y-4 p-5">
    <h2 className="text-lg font-bold">Apply for a booth</h2>
    {!availableBooths && <p className="text-sm">All booths are currently filled. New applications join the waitlist.</p>}
    {error && <p role="alert" className="text-[var(--ph-magenta-text)]">{error}</p>}
    {event.durationDays > 1 && <fieldset><legend className="ph-label">Days you want to sell</legend><div className="mt-2 flex flex-wrap gap-3">{eventDays(event).filter(date => isTodayOrLaterInManila(date)).map(date => <label key={date} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={dates.includes(date)} onChange={e => setDates(previous => e.target.checked ? [...previous, date].sort() : previous.filter(day => day !== date))} />{new Date(`${date}T12:00:00+08:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' })}</label>)}</div></fieldset>}
    <div><label htmlFor="applicationCategory" className="ph-label">Primary product category for this event</label><select id="applicationCategory" className="ph-input" required value={category} onChange={e => setCategory(e.target.value)}><option value="">Choose a category</option>{(event.eligibleCategories?.length ? event.eligibleCategories : categories).map(item => <option key={item}>{item}</option>)}</select></div>
    <div><label htmlFor="plannedProducts" className="ph-label">Products you will bring to this event</label><textarea id="plannedProducts" className="ph-input" required maxLength={1000} rows={3} value={products} onChange={e => setProducts(e.target.value)} /></div>
    <fieldset><legend className="ph-label">Setup needs</legend><div className="mt-2 grid gap-2 sm:grid-cols-2">{needs.map(item => <label key={item} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={setupNeeds.includes(item)} onChange={e => setSetupNeeds(previous => e.target.checked ? [...previous, item] : previous.filter(value => value !== item))} />{item}</label>)}</div></fieldset>
    <div><label htmlFor="setupNotes" className="ph-label">Other setup notes (optional)</label><textarea id="setupNotes" className="ph-input" maxLength={1000} rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></div>
    {event.requiredDocumentLabel && <div><label htmlFor="requiredDocument" className="ph-label">{event.requiredDocumentLabel}</label><input id="requiredDocument" type="file" required accept="application/pdf,image/png,image/jpeg" className="ph-input" onChange={e => setDocument(e.target.files?.[0] || null)} /><p className="mt-1 text-xs text-[var(--text-muted)]">PDF, PNG, or JPG; up to 5 MB. Only you and this event&apos;s organizers can view it.</p></div>}
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={accepted} onChange={e => setAccepted(e.target.checked)} className="mt-1" />I have read the event details, fee, product rules, and cancellation terms.</label>
    <button type="submit" disabled={busy || dates.length === 0} className="ph-btn ph-btn-primary w-full justify-center">{busy ? 'Submitting...' : availableBooths ? 'Submit application' : 'Join waitlist'}</button>
    {userId && <Link href={`/vendors/${userId}`} className="block text-center text-sm underline">Preview your vendor profile</Link>}
  </form>
}

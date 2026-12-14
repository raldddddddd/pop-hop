'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { Event } from '@/lib/local-store'

type Listing = Event & { availableBooths: number; applicationsOpen: boolean; minPrice: number; maxPrice: number }
const categories = ['Thrift', 'Food', 'Handmade', 'Accessories', 'Plants', 'Art', 'Vintage', 'Other']

export default function EventsBrowse() {
  const [events, setEvents] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [date, setDate] = useState('')
  const [area, setArea] = useState('')
  const [category, setCategory] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [openOnly, setOpenOnly] = useState(false)

  useEffect(() => {
    fetch('/api/events').then(async res => { if (!res.ok) throw new Error(await res.text()); return res.json() }).then(setEvents).catch(err => setError(err.message)).finally(() => setLoading(false))
  }, [])

  const shown = events.filter(event => (!date || event.date.slice(0, 10) >= date)
    && (!area || event.address.toLowerCase().includes(area.trim().toLowerCase()))
    && (!category || !event.eligibleCategories?.length || event.eligibleCategories.includes(category))
    && (!maxPrice || event.minPrice <= Number(maxPrice))
    && (!openOnly || (event.availableBooths > 0 && event.applicationsOpen)))

  return <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
    <h1 className="text-3xl font-bold">Browse events</h1>
    <p className="mt-1 text-sm text-[var(--text-muted)]">Find a market that fits your products and schedule.</p>
    <div className="ph-card mt-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
      <div><label htmlFor="eventDate" className="ph-label">From date</label><input id="eventDate" type="date" className="ph-input" value={date} onChange={e => setDate(e.target.value)} /></div>
      <div><label htmlFor="eventArea" className="ph-label">Area</label><input id="eventArea" className="ph-input" value={area} onChange={e => setArea(e.target.value)} placeholder="City or venue" /></div>
      <div><label htmlFor="eventCategory" className="ph-label">Product category</label><select id="eventCategory" className="ph-input" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.map(item => <option key={item}>{item}</option>)}</select></div>
      <div><label htmlFor="eventFee" className="ph-label">Maximum fee (₱)</label><input id="eventFee" type="number" min="0" className="ph-input" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} /></div>
      <label className="flex items-center gap-2 text-sm font-medium lg:pt-7"><input type="checkbox" checked={openOnly} onChange={e => setOpenOnly(e.target.checked)} /> Booths available</label>
    </div>
    {error && <p role="alert" className="mt-5 text-[var(--ph-magenta-text)]">{error}</p>}
    {loading ? <p className="mt-10 text-center">Loading events...</p> : shown.length ? <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{shown.map(event => <Link key={event.id} href={`/events/${event.id}`} className="ph-card block overflow-hidden no-underline">
      {event.imageUrl && <img src={event.imageUrl} alt="" className="h-40 w-full object-cover" />}
      <div className="space-y-2 p-4"><h2 className="text-lg font-bold">{event.title}</h2><p className="text-sm">{new Date(event.date).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}{event.address && ` · ${event.address}`}</p><p className="text-sm">Booth fee: {event.minPrice === event.maxPrice ? `₱${event.minPrice.toLocaleString()}` : `₱${event.minPrice.toLocaleString()}–₱${event.maxPrice.toLocaleString()}`}{event.floorPlanUrl ? ' per day' : ''} · {event.availableBooths ? `${event.durationDays > 1 ? 'Up to ' : ''}${event.availableBooths} booth${event.availableBooths === 1 ? '' : 's'} available${event.durationDays > 1 ? ' per day' : ''}` : 'Waitlist'}</p>{event.applicationDeadline && <p className="text-xs text-[var(--text-muted)]">Apply by {event.applicationDeadline}</p>}</div>
    </Link>)}</div> : <div className="py-20 text-center"><h2 className="text-xl font-semibold">{events.length ? 'No matching events' : 'No events yet'}</h2><p className="mt-2 text-sm text-[var(--text-muted)]">{events.length ? 'Try changing the filters.' : 'Check back when organizers publish a market.'}</p></div>}
  </div>
}

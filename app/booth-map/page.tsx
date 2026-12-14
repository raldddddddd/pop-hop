'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { MapPin, CheckCircle, Clock, Store, ArrowLeft, Loader2 } from 'lucide-react'
import type { BoothView } from '@/lib/client-types'
import type { VendorApplication } from '@/lib/client-types'
import type { Event } from '@/lib/local-store'
import { eventDays, isTodayOrLaterInManila } from '@/lib/event-time'
import BoothFloorPlan from '@/components/BoothFloorPlan'

type BoothStatus = 'occupied' | 'vacant' | 'reserved' | 'pending'

const STATUS_CONFIG: Record<BoothStatus, { label: string; bg: string; border: string; icon: React.ElementType; color: string }> = {
  occupied: { label: 'Occupied',  bg: 'var(--ph-magenta)', border: 'var(--ph-black)', icon: Store,       color: 'var(--on-magenta)' },
  vacant:   { label: 'Available', bg: 'var(--ph-green)',   border: 'var(--ph-black)', icon: CheckCircle, color: 'var(--ph-ink)' },
  pending:  { label: 'Pending',   bg: 'var(--ph-yellow)',  border: 'var(--ph-black)', icon: Clock,       color: 'var(--ph-ink)' },
  reserved: { label: 'Reserved',  bg: 'var(--ph-yellow)',  border: 'var(--ph-black)', icon: Clock,       color: 'var(--ph-ink)' },
}

function BoothMapInner() {
  const searchParams = useSearchParams()
  const eventId = searchParams?.get('eventId')

  const [booths, setBooths] = useState<BoothView[]>([])
  const [eventTitle, setEventTitle] = useState<string | null>(null)
  const [event, setEvent] = useState<Event | null>(null)
  const [application, setApplication] = useState<VendorApplication | null>(null)
  const [currentUser, setCurrentUser] = useState<{ userId: string; name: string } | null>(null)
  const [selectedBoothId, setSelectedBoothId] = useState<string | null>(null)
  const [selecting, setSelecting] = useState(false)
  const [actionError, setActionError] = useState('')
  const [days, setDays] = useState<string[]>([])
  const [date, setDate] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!eventId) return
    let cancelled = false

    fetch(`/api/events/${eventId}`).then(async response => {
      if (!response.ok) throw new Error()
      const ev = await response.json() as Event
      const selectedDate = eventDays(ev).includes(date) ? date : eventDays(ev).find(day => isTodayOrLaterInManila(day)) || eventDays(ev)[0]
      const [boothsData, auth]: [BoothView[], { user: { userId: string; name: string } } | null] = await Promise.all([
        fetch(`/api/booths/${eventId}?date=${selectedDate}`).then(r => { if (!r.ok) throw new Error(); return r.json() }),
        fetch('/api/auth/me').then(r => r.ok ? r.json() : null),
      ])
      if (cancelled) return
      setBooths(boothsData.sort((a, b) => a.number - b.number))
      setEvent(ev); setEventTitle(ev.title); setDays(eventDays(ev)); setDate(selectedDate)
      if (auth?.user) {
        setCurrentUser(auth.user)
        const response = await fetch(`/api/applications/user/${auth.user.userId}?all=1`)
        if (response.ok) { const result = await response.json(); if (!cancelled) setApplication((result.data as VendorApplication[]).find(item => item.eventId === eventId) || null) }
      }
      if (cancelled) return
      setError(false)
      setLoading(false)
    })
    .catch(() => {
      if (cancelled) return
      setError(true)
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [eventId, date])

  if (loading && eventId) {
    return (
      <div style={{ textAlign: 'center', padding: '64px', color: 'var(--text-muted)' }}>
        <Loader2 size={32} className="animate-spin mx-auto mb-4" />
        <p>Loading booth map...</p>
      </div>
    )
  }

  if (error || !eventId) {
    return (
      <div style={{ textAlign: 'center', padding: '64px', color: 'var(--text-muted)' }}>
        <MapPin size={48} style={{ opacity: 0.3, margin: '0 auto 16px' }} />
        <p style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--foreground)' }}>Map Not Available</p>
        <p style={{ fontSize: '0.85rem', marginBottom: '24px' }}>Please select a specific event from your dashboard to view its booth map.</p>
        <Link href="/dashboard/vendor" className="ph-btn ph-btn-secondary">
          <ArrowLeft size={16} /> Go Back
        </Link>
      </div>
    )
  }

  // Calculate stats
  const total = booths.length
  const occupied = booths.filter(b => b.vendorId).length
  const vacant = total - occupied
  const selectedBooth = booths.find(booth => booth.id === selectedBoothId)
  const canChoose = !!(event && event.id === eventId && event.status !== 'CANCELLED' && isTodayOrLaterInManila(date) && application?.eventId === eventId && application.status === 'APPROVED' && application.paymentStatus !== 'PENDING' && (!(application.paymentDueDate || event.paymentDeadline) || isTodayOrLaterInManila(application.paymentDueDate || event.paymentDeadline!)) && (application.dates || eventDays(event)).includes(date) && !application.bookings?.some(booking => booking.date === date))

  async function chooseBooth() {
    if (!selectedBooth || !canChoose || selectedBooth.vendorId) return
    setSelecting(true); setActionError('')
    try {
      const response = await fetch('/api/booths/select', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ boothId: selectedBooth.id, date }) })
      if (!response.ok) throw new Error(await response.text())
      setBooths(previous => previous.map(booth => booth.id === selectedBooth.id ? { ...booth, vendorId: currentUser!.userId, vendor: { id: currentUser!.userId, name: currentUser!.name } } : booth))
      setApplication(previous => previous ? { ...previous, bookings: [...previous.bookings, { date, number: selectedBooth.number }], amountDue: Math.round((previous.amountDue + (selectedBooth.price ?? event!.price)) * 100) / 100, balanceDue: Math.round((previous.balanceDue + (selectedBooth.price ?? event!.price)) * 100) / 100 } : previous)
      setSelectedBoothId(null)
    } catch (error) { setActionError(error instanceof Error ? error.message : 'Could not choose booth') }
    finally { setSelecting(false) }
  }

  return (
    <>
      <div style={{
        background: 'var(--ph-dark-panel)',
        color: 'var(--on-dark-panel)',
        padding: '32px 24px 24px',
        borderBottom: '2.5px solid var(--ph-black)',
      }}>
        <div style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <p style={{ color: 'var(--ph-yellow)', fontWeight: 700, fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '6px' }}>Event Map</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <MapPin size={28} color="var(--ph-magenta)" strokeWidth={2.5} />
              <h1 style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 800,
                fontSize: 'clamp(1.5rem, 4vw, 2.4rem)',
                margin: 0,
                lineHeight: 1,
              }}>
                {eventTitle || 'Booth Map'}
              </h1>
            </div>
            <p style={{ opacity: 0.7, fontSize: '0.9rem', margin: 0 }}>
              Live snapshot of booth availability for this event.
            </p>
          </div>
          <Link href="/dashboard/vendor" className="ph-btn ph-btn-ghost" style={{ padding: '8px 16px' }}>
            <ArrowLeft size={16} /> Back
          </Link>
        </div>
      </div>

      <div style={{ padding: '16px 24px', borderBottom: '2px solid var(--border-color-soft)', background: 'var(--surface)' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
          <span style={{ fontWeight: 700, fontSize: '0.8rem', letterSpacing: '0.06em', textTransform: 'uppercase', opacity: 0.6 }}>Legend:</span>
          {(['vacant', 'occupied'] as BoothStatus[]).map((key) => {
            const cfg = STATUS_CONFIG[key]
            const Icon = cfg.icon
            return (
              <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  width: '18px', height: '18px', borderRadius: '4px',
                  background: cfg.bg, border: `2px solid ${cfg.border}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icon size={11} color={cfg.color} strokeWidth={2.5} />
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{cfg.label}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div style={{ padding: '32px 24px', maxWidth: '900px', margin: '0 auto' }}>
        {days.length > 1 && <div className="mb-5 flex items-center gap-3"><label htmlFor="mapDay" className="text-sm font-semibold">Market day</label><select id="mapDay" className="ph-input w-auto" value={date} onChange={e => { setDate(e.target.value); setSelectedBoothId(null) }}>{days.map(day => <option key={day} value={day}>{day}</option>)}</select></div>}
        {actionError && <p role="alert" className="mb-4 text-[var(--ph-magenta-text)]">{actionError}</p>}
        {event?.floorPlanUrl && <div className="mb-6">
          <BoothFloorPlan imageUrl={event.floorPlanUrl} booths={booths} selectedId={selectedBoothId} onBoothClick={booth => setSelectedBoothId(booth.id)} />
          <p className="mt-3 text-sm">{canChoose ? 'Choose a free booth. Submit payment proof after reserving all your days.' : application?.bookings?.some(booking => booking.date === date) ? 'Your booth for this day is reserved.' : application?.status === 'APPROVED' && (application.paymentDueDate || event.paymentDeadline) && !isTodayOrLaterInManila(application.paymentDueDate || event.paymentDeadline!) ? 'The booth selection deadline has passed.' : application?.paymentStatus === 'PENDING' ? 'Payment proof is under review.' : 'Booth selection opens after approval.'}</p>
          {selectedBooth && <div className="mt-3 flex flex-wrap items-center gap-3"><strong>Booth #{selectedBooth.number}{selectedBooth.type ? ` · ${selectedBooth.type}` : ''}</strong><span className="text-sm">₱{(selectedBooth.price ?? event.price).toLocaleString('en-PH')} per day · {selectedBooth.vendorId ? 'Taken' : 'Available'}</span>{selectedBooth.width && selectedBooth.depth && <span className="text-sm">{selectedBooth.width} × {selectedBooth.depth} m</span>}{selectedBooth.details && <span className="text-sm">{selectedBooth.details}</span>}{canChoose && !selectedBooth.vendorId && <button className="ph-btn ph-btn-primary" disabled={selecting} onClick={chooseBooth}>{selecting ? 'Reserving…' : 'Reserve this booth'}</button>}</div>}
          {booths.some(booth => booth.x === undefined || booth.y === undefined) && <p className="mt-2 text-xs text-[var(--text-muted)]">Some booths have not been placed on the floor plan yet.</p>}
        </div>}
        <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
          <div className="ph-badge ph-badge-yellow" style={{ fontSize: '0.8rem' }}>Total: {total}</div>
          <div className="ph-badge" style={{ background: 'var(--ph-green)', color: 'var(--ph-ink)', fontSize: '0.8rem' }}>Available: {vacant}</div>
          <div className="ph-badge ph-badge-magenta" style={{ fontSize: '0.8rem' }}>Occupied: {occupied}</div>
        </div>

        {!event?.floorPlanUrl && <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))',
          gap: '12px',
        }}>
          {booths.map(booth => {
            const status: BoothStatus = booth.vendorId ? 'occupied' : 'vacant'
            const cfg = STATUS_CONFIG[status]
            const Icon = cfg.icon

            return (
              <div
                key={booth.id}
                title={status === 'vacant' ? `Booth #${booth.number} — Available` : `Booth #${booth.number} — Assigned`}
                style={{
                  minHeight: '80px',
                  background: cfg.bg,
                  border: `2.5px solid ${cfg.border}`,
                  borderRadius: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                  padding: '8px',
                  boxShadow: `3px 3px 0 ${cfg.border}`,
                }}
              >
                <Icon size={18} color={cfg.color} strokeWidth={2.5} />
                <span style={{ fontWeight: 800, fontSize: '0.85rem', color: cfg.color, fontFamily: 'var(--font-display)' }}>
                  #{booth.number}
                </span>
                {booth.vendor && (
                  <span style={{
                    fontSize: '0.65rem', color: cfg.color,
                    opacity: 0.9, textAlign: 'center', lineHeight: 1.2,
                    maxWidth: '68px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
                  }}>
                    {booth.vendor.name.split(' ')[0]}
                  </span>
                )}
              </div>
            )
          })}
        </div>}
      </div>
    </>
  )
}

export default function BoothMapPage() {
  return (
    <div style={{ background: 'var(--background)', minHeight: '100dvh', color: 'var(--foreground)' }}>
      <Suspense fallback={<div style={{ padding: '64px', textAlign: 'center' }}><Loader2 className="animate-spin" /></div>}>
        <BoothMapInner />
      </Suspense>
    </div>
  )
}

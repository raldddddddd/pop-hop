'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getClientUser } from '@/lib/auth'
import type { AnnouncementView, VendorApplication } from '@/lib/client-types'
import { eventDays, isTodayOrLaterInManila } from '@/lib/event-time'
import {
  ShoppingBag, MessageCircle, CreditCard, MapPin,
  Clock, CheckCircle, XCircle, ChevronRight, History,
  LayoutDashboard,
} from 'lucide-react'

const STATUS_COLOR: Record<string, string> = {
  APPROVED: 'var(--ph-green)',
  REJECTED: 'var(--ph-magenta)',
  PENDING:  'var(--ph-blue)',
}
const STATUS_TEXT: Record<string, string> = {
  APPROVED: '#0D0D0D',
  REJECTED: 'var(--on-magenta)',
  PENDING:  '#0D0D0D',
}

const PAYMENT_BADGE: Record<string, string> = {
  UNPAID:   'ph-badge-yellow',
  PENDING:  'ph-badge-blue',
  VERIFIED: 'ph-badge-green',
  REJECTED: 'ph-badge-magenta',
}

const PAYMENT_ICON: Record<string, typeof Clock> = {
  UNPAID:   CreditCard,
  PENDING:  Clock,
  VERIFIED: CheckCircle,
  REJECTED: XCircle,
}

type Tab = 'active' | 'history'

export default function VendorDashboard() {
  const [applications, setApplications]       = useState<VendorApplication[]>([])
  const [page, setPage]                       = useState(1)
  const [hasMore, setHasMore]                 = useState(false)
  const [announcementsMap, setAnnouncementsMap] = useState<Record<string, AnnouncementView[]>>({})
  const [userName, setUserName]               = useState('')
  const [needsProfile, setNeedsProfile]       = useState(false)
  const [tab, setTab]                         = useState<Tab>('active')
  const [proofFiles, setProofFiles]           = useState<Record<string, File>>({})
  const [paymentReferences, setPaymentReferences] = useState<Record<string, string>>({})
  const [actionError, setActionError]         = useState('')
  const [busyId, setBusyId]                   = useState<string | null>(null)
  const [busyLabel, setBusyLabel]             = useState('')
  const [dateChoices, setDateChoices]         = useState<Record<string, string[]>>({})
  const [total, setTotal]                     = useState(0)
  const [loading, setLoading]                 = useState(true)

  useEffect(() => {
    getClientUser().then(user => {
      if (!user || user.role !== 'VENDOR') { setActionError('Vendor sign-in required'); setLoading(false); return }
      setUserName(user.name || 'Vendor')
      const userId = user.userId

      fetch(`/api/vendor-profile?userId=${userId}`)
        .then(r => r.json())
        .then(res => { if (!res.data?.shopName || !res.data?.products) setNeedsProfile(true) })

      fetch(`/api/applications/user/${userId}?page=${page}&tab=${tab}`)
        .then(async r => { if (!r.ok) throw new Error(await r.text()); return r.json() })
        .then(res => {
          setApplications(res.data || [])
          setHasMore(res.hasMore)
          setTotal(res.overallTotal)
        })
        .catch(error => setActionError(error.message))
        .finally(() => setLoading(false))
    })
  }, [page, tab])

  useEffect(() => {
    applications.forEach(app => {
      fetch(`/api/announcements/${app.event.id}`)
        .then(r => r.json())
        .then(data => setAnnouncementsMap(prev => ({ ...prev, [app.event.id]: data })))
    })
  }, [applications])

  const displayed = applications

  const uploadPayment = async (appId: string) => {
    const file = proofFiles[appId]
    if (!file) return setActionError('Choose a payment image first')
    const form = new FormData()
    form.set('applicationId', appId)
    form.set('file', file)
    form.set('paymentReference', paymentReferences[appId] || '')
    setBusyId(appId); setBusyLabel('Uploading payment proof…'); setActionError('')
    try {
      const res = await fetch('/api/payments/upload', { method: 'POST', body: form })
      if (!res.ok) throw new Error(await res.text())
      location.reload()
    } catch (error) { setActionError((error as Error).message); setBusyId(null) }
  }

  const withdraw = async (appId: string, paid: boolean) => {
    if (!window.confirm(paid ? 'Withdraw this application? Contact the organizer about your payment.' : 'Withdraw this application?')) return
    setBusyId(appId); setBusyLabel('Withdrawing application…'); setActionError('')
    try {
      const res = await fetch(`/api/applications/${appId}`, { method: 'DELETE' })
      if (!res.ok) throw new Error(await res.text())
      location.reload()
    } catch (error) { setActionError((error as Error).message); setBusyId(null) }
  }

  const requestDates = async (app: VendorApplication) => {
    setBusyId(app.id); setBusyLabel('Sending date request…'); setActionError('')
    try {
      const res = await fetch(`/api/applications/${app.id}/dates`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dates: dateChoices[app.id] || app.dates || eventDays(app.event) }) })
      if (!res.ok) throw new Error(await res.text())
      location.reload()
    } catch (error) { setActionError((error as Error).message); setBusyId(null) }
  }

  return (
    <div style={{ background: 'var(--background)', minHeight: '100dvh', paddingBottom: '40px' }}>

      {/* ── HEADER ── */}
      <div style={{
        background: 'var(--ph-dark-panel)',
        padding: '24px 16px 20px',
        borderBottom: '2.5px solid var(--ph-black)',
      }}>
        <div style={{ maxWidth: '960px', margin: '0 auto' }}>
        <p style={{ color: 'var(--ph-blue)', fontWeight: 700, fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '4px' }}>Vendor</p>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
          <h1 style={{ fontFamily: 'var(--font-brand)', fontWeight: 800, fontSize: '1.8rem', color: 'var(--on-dark-panel)', margin: 0 }}>
            Hey, {userName.split(' ')[0]}!
          </h1>
          <Link href="/dashboard/vendor/profile" className="ph-btn ph-btn-ghost" style={{ fontSize: '0.75rem', padding: '6px 12px', flexShrink: 0 }}>
            <ShoppingBag size={13} />
            Profile
          </Link>
        </div>
        <p style={{ color: 'var(--on-dark-panel)', fontSize: '0.85rem', marginTop: '6px' }}>
          {total} total application{total !== 1 ? 's' : ''}
        </p>
        </div>
      </div>

      {needsProfile && (
        <div style={{ background: 'var(--ph-magenta)', color: 'var(--on-magenta)', padding: '12px 16px', textAlign: 'center', fontSize: '0.85rem', fontWeight: 700 }}>
          Complete your profile to get approved faster —{' '}
          <Link href="/dashboard/vendor/profile" style={{ color: 'var(--ph-yellow)', textDecoration: 'underline' }}>Go to Profile →</Link>
        </div>
      )}

      <div style={{ padding: '16px', maxWidth: '992px', margin: '0 auto' }}>
        {actionError && <p role="alert" style={{ color: 'var(--ph-magenta-text)', marginBottom: '12px' }}>{actionError}</p>}

        {/* Browse CTA */}
        <Link href="/dashboard/vendor/events" className="ph-card" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 20px', textDecoration: 'none', marginBottom: '20px',
          background: 'var(--ph-magenta)',
        }}>
          <div>
            <p style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1rem', color: 'var(--on-magenta)', margin: 0 }}>Browse Open Events</p>
            <p style={{ fontSize: '0.8rem', color: 'var(--on-magenta)', margin: '2px 0 0' }}>Find your next market opportunity</p>
          </div>
          <ChevronRight size={22} color="var(--on-magenta)" />
        </Link>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '0', marginBottom: '16px', border: '2.5px solid var(--ph-black)', borderRadius: '10px', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
          {([['active', 'Active', LayoutDashboard], ['history', 'History', History]] as const).map(([value, label, Icon]) => (
            <button
              key={value}
              onClick={() => { setLoading(true); setTab(value); setPage(1) }}
              style={{
                flex: 1,
                padding: '10px 12px',
                fontWeight: 700,
                fontSize: '0.85rem',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                background: tab === value ? 'var(--ph-dark-panel)' : 'var(--surface)',
                color: tab === value ? 'var(--ph-yellow)' : 'var(--foreground)',
                transition: 'background 0.15s, color 0.15s',
                borderRight: value === 'active' ? '2px solid var(--ph-black)' : 'none',
              }}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>

        {/* Applications list */}
        {loading ? <p>Loading applications...</p> : displayed.length === 0 ? (
          <div className="ph-card" style={{ padding: '32px', textAlign: 'center', background: 'var(--surface)' }}>
            <ShoppingBag size={40} strokeWidth={1.5} style={{ marginBottom: '12px', opacity: 0.3, display: 'block', margin: '0 auto 12px' }} />
            <p style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem', marginBottom: '8px', color: 'var(--foreground)' }}>
              {tab === 'active' ? 'No active applications' : 'No past or withdrawn applications'}
            </p>
            <p style={{ fontSize: '0.85rem', opacity: 0.6, marginBottom: '16px', color: 'var(--foreground)' }}>
              {tab === 'active' ? 'Browse events and apply for a booth!' : 'Events you\'ve participated in will appear here.'}
            </p>
            {tab === 'active' && <Link href="/dashboard/vendor/events" className="ph-btn ph-btn-primary">Browse Events</Link>}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 350px), 1fr))', gap: '20px' }}>
            {displayed.map(app => {
              const PayIcon = PAYMENT_ICON[app.paymentStatus] || CreditCard
              const selectedDays = dateChoices[app.id] || app.dates || eventDays(app.event)
              const allBoothsChosen = !app.event.floorPlanUrl || (app.dates || eventDays(app.event)).every(day => app.bookings.some(booking => booking.date === day))
              return (
                <div key={app.id} className="ph-card" style={{ padding: '0', overflow: 'hidden', background: 'var(--surface)' }}>
                  <div role="status" className="px-4 text-sm">{busyId === app.id && <p className="pt-3">{busyLabel}</p>}</div>

                  {app.event.imageUrl && (
                    <img src={app.event.imageUrl} alt={app.event.title}
                      style={{ width: '100%', height: '100px', objectFit: 'cover', borderBottom: '2px solid var(--ph-black)' }}
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                    />
                  )}

                  <div style={{ padding: '14px' }}>
                    {/* Header row */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                      <div>
                        <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1rem', margin: '0 0 2px', color: 'var(--foreground)' }}>
                          {app.event.title}
                        </h3>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                          {new Date(app.event.date).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}
                          {app.event.address && ` · ${app.event.address}`}
                        </p>
                      </div>
                      <span style={{
                        flexShrink: 0,
                        background: STATUS_COLOR[app.status] || 'var(--surface-alt)',
                        border: '2px solid var(--ph-black)',
                        borderRadius: '999px',
                        padding: '2px 10px',
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        color: STATUS_TEXT[app.status] || 'var(--foreground)',
                      }}>
                        {app.status}
                      </span>
                    </div>

                    {/* Meta */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                      <span className={`ph-badge ${PAYMENT_BADGE[app.paymentStatus] || 'ph-badge-yellow'}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <PayIcon size={10} strokeWidth={2.5} />
                        {app.paymentStatus}
                      </span>
                      {app.booth && (
                        <span className="ph-badge ph-badge-lavender" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <MapPin size={10} strokeWidth={2.5} />
                          Booth #{app.booth.number}
                        </span>
                      )}
                      {app.status === 'WITHDRAWN' && app.paymentStatus === 'VERIFIED' && <span style={{ fontSize: '0.75rem' }}>Contact the organizer about your payment.</span>}
                      {app.event.status === 'CANCELLED' && <span className="ph-badge ph-badge-magenta">Event cancelled</span>}
                    </div>

                    {app.decisionNote && app.status !== 'PENDING' && <p className="mb-3 text-sm"><strong>Organizer note:</strong> {app.decisionNote}</p>}
                    {!!app.dates?.length && <p className="mb-2 text-sm"><strong>Booked days:</strong> {app.dates.join(', ')}</p>}
                    {!!app.bookings?.length && <p className="mb-2 text-sm"><strong>Booths:</strong> {app.bookings.map(booking => `${booking.date}: #${booking.number}${booking.checkedInAt ? ' (checked in)' : ''}`).join(' · ')}</p>}
                    {app.status === 'APPROVED' && (app.balanceDue > 0 || !allBoothsChosen) && (app.paymentDueDate || app.event.paymentDeadline) && <p className="mb-2 text-sm"><strong>Reserve and submit payment proof by:</strong> {app.paymentDueDate || app.event.paymentDeadline}</p>}
                    {app.status === 'APPROVED' && app.balanceDue > 0 && <p className="mb-2 text-sm"><strong>Amount still due:</strong> ₱{app.balanceDue.toLocaleString('en-PH')}</p>}
                    {app.requestedDates ? <p className="mb-3 text-sm">Date change awaiting organizer review: {app.requestedDates.join(', ')}</p> : (app.status === 'PENDING' || app.status === 'WAITLISTED' || app.status === 'APPROVED') && eventDays(app.event).length > 1 && app.event.status !== 'CANCELLED' && <details className="mb-3 text-sm"><summary className="cursor-pointer font-semibold">Request different days</summary><div className="mt-2 space-y-2">{eventDays(app.event).map(day => <label key={day} className="flex items-center gap-2"><input type="checkbox" checked={selectedDays.includes(day)} disabled={!isTodayOrLaterInManila(day)} onChange={event => setDateChoices(previous => ({ ...previous, [app.id]: event.target.checked ? [...selectedDays, day].sort() : selectedDays.filter(item => item !== day) }))} />{day}</label>)}<button className="ph-btn ph-btn-secondary" disabled={Boolean(busyId) || selectedDays.length === 0} onClick={() => requestDates(app)}>{busyId === app.id ? 'Sending…' : 'Send request'}</button></div></details>}

                    {app.status === 'PENDING' && (
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Clock size={12} strokeWidth={2} />
                        Waiting for organizer approval
                      </p>
                    )}

                    {app.status === 'APPROVED' && app.balanceDue > 0 && app.event.paymentDetails && <div className="mb-3 rounded-lg border p-3 text-sm"><strong>Payment instructions</strong><p className="mt-1 whitespace-pre-wrap">{app.event.paymentDetails}</p></div>}

                    {/* Payment upload */}
                    {app.status === 'APPROVED' && app.event.status !== 'CANCELLED' && app.balanceDue > 0 && (
                      <div style={{ marginBottom: '12px' }}>
                        {!allBoothsChosen ? (
                          <p className="text-sm">Choose a booth for each booked day before submitting payment proof. <Link href={`/booth-map?eventId=${app.event.id}`} className="underline">Choose booths</Link></p>
                        ) : app.paymentStatus === 'PENDING' ? (
                          <p className="text-sm">Payment proof submitted. Waiting for organizer review.</p>
                        ) : (
                          <>
                            <label htmlFor={`reference-${app.id}`} className="ph-label">Payment reference (optional)</label><input id={`reference-${app.id}`} className="ph-input mb-2" maxLength={100} value={paymentReferences[app.id] || ''} onChange={e => setPaymentReferences(previous => ({ ...previous, [app.id]: e.target.value }))} placeholder="GCash or bank transaction ID" />
                            <label htmlFor={`proof-${app.id}`} style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '6px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Upload Payment Proof</label>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <input
                                type="file"
                                id={`proof-${app.id}`}
                                accept="image/jpeg,image/png,image/webp"
                                className="ph-input"
                                style={{ fontSize: '0.82rem', flex: 1 }}
                                onChange={e => { const file = e.target.files?.[0]; if (file) setProofFiles(prev => ({ ...prev, [app.id]: file })) }}
                              />
                              <button
                                onClick={() => uploadPayment(app.id)}
                                disabled={Boolean(busyId)}
                                className="ph-btn ph-btn-primary"
                                style={{ fontSize: '0.75rem', padding: '6px 12px', flexShrink: 0 }}
                              >
                                {busyId === app.id ? 'Submitting…' : 'Submit proof'}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* Already uploaded proof preview */}
                    {app.paymentProof && app.paymentStatus !== 'UNPAID' && (
                      <div style={{ marginBottom: '12px' }}>
                        <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '4px' }}>Payment Proof</p>
                        <a href={app.paymentProof} target="_blank" rel="noopener noreferrer">
                          <img
                            src={app.paymentProof}
                            alt="Payment proof"
                            style={{ width: '100%', maxHeight: '100px', objectFit: 'cover', borderRadius: '8px', border: '2px solid var(--ph-black)', cursor: 'pointer' }}
                            onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
                          />
                        </a>
                      </div>
                    )}
                    {app.paymentSubmittedAt && <p className="mb-2 text-sm">Submitted {new Date(app.paymentSubmittedAt).toLocaleString('en-PH')}{app.paymentReference && ` · Reference: ${app.paymentReference}`}</p>}
                    {app.paymentVerifiedAt && <p className="mb-2 text-sm"><strong>Payment verified:</strong> ₱{(app.paymentAmount ?? app.event.price).toLocaleString('en-PH')} on {new Date(app.paymentVerifiedAt).toLocaleString('en-PH')}</p>}
                    {app.refundStatus && <p className="mb-2 text-sm"><strong>Refund:</strong> {app.refundStatus === 'PENDING' ? 'Pending with organizer' : `₱${(app.refundAmount || 0).toLocaleString('en-PH')} recorded on ${new Date(app.refundAt || '').toLocaleString('en-PH')}`}</p>}
                    {(app.amountDue > 0 || (app.paymentAmount || 0) > 0) && <Link href={`/payments/${app.id}`} className="mb-3 inline-block text-sm underline">View payment record</Link>}

                    {/* Announcements */}
                    {(announcementsMap[app.event.id]?.length ?? 0) > 0 && (
                      <div style={{
                        background: 'var(--surface-alt)',
                        borderRadius: '8px',
                        padding: '10px 12px',
                        marginBottom: '10px',
                      }}>
                        <p style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <MessageCircle size={11} strokeWidth={2.5} /> Announcements
                        </p>
                        {announcementsMap[app.event.id].slice(0, 2).map(a => (
                          <div key={a.id} style={{ marginBottom: '6px', borderLeft: '3px solid var(--ph-magenta)', paddingLeft: '8px' }}>
                            <p style={{ fontWeight: 700, fontSize: '0.82rem', margin: '0 0 1px', color: 'var(--foreground)' }}>{a.title}</p>
                            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>{a.content}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Organizer Rating */}
                    {app.organizerRating && (
                      <div style={{
                        background: 'var(--surface-alt)',
                        borderRadius: '8px',
                        padding: '10px 12px',
                        marginBottom: '10px',
                        border: '1px solid var(--ph-orange)'
                      }}>
                        <p style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px' }}>
                          Organizer Feedback
                        </p>
                        <p style={{ margin: '0 0 4px', color: 'var(--ph-orange)' }}>{'★'.repeat(app.organizerRating)}{'☆'.repeat(5 - app.organizerRating)}</p>
                        {app.organizerFeedback && <p style={{ fontSize: '0.85rem', margin: 0 }}>{app.organizerFeedback}</p>}
                      </div>
                    )}

                    {/* Actions */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <Link
                        href={`/dashboard/chat/${app.eventId}/${app.event.organizerId}`}
                        className="ph-btn ph-btn-ghost"
                        style={{ fontSize: '0.8rem', padding: '7px 14px' }}
                      >
                        <MessageCircle size={13} />
                        Chat with Organizer
                      </Link>
                      {app.status === 'APPROVED' && (
                        <Link
                          href={`/booth-map?eventId=${app.eventId}`}
                          className="ph-btn ph-btn-ghost"
                          style={{ fontSize: '0.8rem', padding: '7px 14px' }}
                        >
                          <MapPin size={13} />
                          Booth Map
                        </Link>
                      )}
                      {tab === 'active' && ['PENDING', 'WAITLISTED', 'APPROVED'].includes(app.status) && (
                        <button onClick={() => withdraw(app.id, app.paymentStatus === 'VERIFIED')} disabled={Boolean(busyId)} className="ph-btn ph-btn-ghost" style={{ fontSize: '0.8rem', padding: '7px 14px' }}>{busyId === app.id ? 'Withdrawing…' : 'Withdraw'}</button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination */}
        {(page > 1 || hasMore) && (
          <div style={{ display: 'flex', gap: '10px', marginTop: '16px', justifyContent: 'center' }}>
            <button onClick={() => { setLoading(true); setPage(p => Math.max(p - 1, 1)) }} disabled={page === 1} className="ph-btn ph-btn-ghost" style={{ fontSize: '0.85rem' }}>← Prev</button>
            <span style={{ display: 'flex', alignItems: 'center', fontWeight: 600, fontSize: '0.85rem', color: 'var(--foreground)' }}>Page {page}</span>
            <button onClick={() => { setLoading(true); setPage(p => p + 1) }} disabled={!hasMore} className="ph-btn ph-btn-ghost" style={{ fontSize: '0.85rem' }}>Next →</button>
          </div>
        )}
      </div>
    </div>
  )
}

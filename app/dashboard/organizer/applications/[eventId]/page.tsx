'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import type { OrganizerApplication } from '@/lib/client-types'
import { eventEndTime } from '@/lib/event-time'
import {
  MessageCircle, ChevronDown, ChevronUp, CheckCircle,
  XCircle, Check, X, CreditCard, ArrowLeft
} from 'lucide-react'

export default function ApplicationsPage() {
  const { eventId } = useParams()
  const [applications, setApplications] = useState<OrganizerApplication[]>([])
  const [openedAt] = useState(() => Date.now())
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionError, setActionError] = useState('')
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({})

  useEffect(() => {
    fetch(`/api/applications/event/${eventId}?page=${page}`)
      .then(async res => { if (!res.ok) throw new Error(await res.text()); return res.json() })
      .then(res => {
        setApplications(res.data || [])
        setHasMore(res.hasMore)
        setLoading(false)
      })
      .catch(error => { setActionError(error.message); setLoading(false) })
  }, [eventId, page])

  const submitAction = async (id: string, request: () => Promise<Response>) => {
    setPendingId(id); setActionError('')
    try {
      const res = await request()
      if (!res.ok) throw new Error(await res.text())
      location.reload()
    } catch (error) { setActionError((error as Error).message); setPendingId(null) }
  }

  const updateStatus = (id: string, status: string) => submitAction(id, () => fetch(`/api/applications/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, decisionNote: decisionNotes[id] ?? applications.find(app => app.id === id)?.decisionNote ?? '' }),
    }))

  const verifyPayment = (id: string, status: string) => submitAction(id, () => fetch('/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ applicationId: id, status })
    }))

  const reviewDates = (id: string, approved: boolean) => submitAction(id, () => fetch(`/api/applications/${id}/dates`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ approved }) }))

  const recordRefund = async (id: string, maxAmount: number) => {
    const entered = window.prompt('Refund amount in PHP', String(maxAmount))
    if (entered === null) return
    await submitAction(id, () => fetch('/api/payments/refund', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ applicationId: id, amount: Number(entered) }) }))
  }

  const rateVendor = (id: string, rating: number, feedback: string) => submitAction(id, () => fetch(`/api/applications/${id}/rate`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, feedback })
    }))

  return (
    <div style={{ background: 'var(--background)', minHeight: '100dvh', paddingBottom: '60px', color: 'var(--foreground)' }}>

      {/* ── HEADER ── */}
      <div style={{
        background: 'var(--ph-dark-panel)',
        padding: '24px 16px 20px',
        borderBottom: '2.5px solid var(--ph-black)',
      }}>
        <div style={{ maxWidth: '568px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <div>
          <p style={{ color: 'var(--ph-green)', fontWeight: 700, fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '4px' }}>
            Organizer
          </p>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--on-dark-panel)', margin: 0 }}>
            Applications
          </h1>
        </div>
        <Link href="/dashboard/organizer" className="ph-btn ph-btn-ghost" style={{ fontSize: '0.8rem', padding: '6px 12px' }}>
          <ArrowLeft size={14} /> Back
        </Link>
        </div>
      </div>

      <div style={{ padding: '20px 16px', maxWidth: '600px', margin: '0 auto' }}>
        {actionError && <p role="alert" style={{ color: 'var(--ph-magenta-text)', marginBottom: '12px' }}>{actionError}</p>}

        {loading ? <p>Loading applications...</p> : applications.length === 0 ? (
          <div className="ph-card" style={{ padding: '32px', textAlign: 'center', background: 'var(--surface)' }}>
            <p style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem', marginBottom: '8px' }}>No applications yet</p>
            <p style={{ fontSize: '0.85rem', opacity: 0.6 }}>When vendors apply, they will appear here.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {applications.map(app => {
              const profile = app.user?.vendorProfile
              const isExpanded = expanded === app.id
              const canRate = app.status === 'APPROVED' && app.event.status !== 'CANCELLED' && !app.organizerRating && eventEndTime(app.event.date, app.event.durationDays) < openedAt

              return (
                <div key={app.id} className="ph-card" style={{ background: 'var(--surface)', padding: '16px' }}>
                  <div role="status" className="text-sm">{pendingId === app.id && <p>Saving changes…</p>}</div>

                  {/* TOP ROW */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>

                    {/* LEFT: Vendor Info */}
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', flex: 1 }}>
                      {/* Profile image */}
                      {profile?.imageUrl ? (
                        <img src={profile.imageUrl} alt={app.user.name}
                          style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--border-color)', flexShrink: 0 }}
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
                      ) : (
                        <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--surface-alt)', border: '2px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <span style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                            {app.user.name?.[0]?.toUpperCase()}
                          </span>
                        </div>
                      )}

                      <div>
                        <p style={{ fontWeight: 800, fontSize: '1.1rem', margin: '0 0 2px' }}>{app.user.name}</p>
                        <Link href={`/vendors/${app.userId}`} style={{ fontSize: '0.75rem' }}>Public profile</Link>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>{app.user.email}</p>
                        
                        {/* Tags */}
                        {profile?.productType && (
                          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '6px' }}>
                            {profile.productType.split(',').map((tag: string) => (
                              <span key={tag.trim()} style={{ background: 'var(--ph-lavender)', color: 'var(--ph-ink)', padding: '2px 8px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase' }}>
                                {tag.trim()}
                              </span>
                            ))}
                          </div>
                        )}

                        <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>Status:</span>
                          <span style={{
                            fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', padding: '2px 8px', borderRadius: '999px',
                            background: app.status === 'APPROVED' ? 'var(--ph-green)' : app.status === 'REJECTED' ? 'var(--ph-magenta)' : 'var(--ph-yellow)',
                            color: app.status === 'REJECTED' ? 'var(--on-magenta)' : 'var(--ph-ink)'
                          }}>
                            {app.status}
                          </span>
                        </div>

                        {profile && (
                          <button
                            onClick={() => setExpanded(isExpanded ? null : app.id)}
                            style={{
                              background: 'none', border: 'none', padding: 0, marginTop: '8px',
                              fontSize: '0.75rem', fontWeight: 700, color: 'var(--ph-blue)', cursor: 'pointer',
                              display: 'flex', alignItems: 'center', gap: '4px'
                            }}
                          >
                            {isExpanded ? <><ChevronUp size={12} /> Hide Details</> : <><ChevronDown size={12} /> View Vendor Details</>}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* RIGHT: Actions */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flexShrink: 0, alignItems: 'flex-end' }}>
                      {app.status === 'PENDING' && (
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button onClick={() => updateStatus(app.id, 'APPROVED')} disabled={Boolean(pendingId)} className="ph-btn ph-btn-primary" style={{ padding: '6px 10px', fontSize: '0.75rem', minWidth: 'auto' }}>
                            <Check size={14} /> Approve
                          </button>
                          <button onClick={() => updateStatus(app.id, 'REJECTED')} disabled={Boolean(pendingId)} className="ph-btn ph-btn-secondary" style={{ padding: '6px 10px', fontSize: '0.75rem', minWidth: 'auto' }}>
                            <X size={14} /> Reject
                          </button>
                        </div>
                      )}
                      <Link href={`/dashboard/chat/${eventId}/${app.userId}`} className="ph-btn ph-btn-ghost" style={{ padding: '6px 12px', fontSize: '0.75rem' }}>
                        <MessageCircle size={14} /> Chat
                      </Link>
                    </div>
                  </div>

                  {/* EXPANDED: Vendor Profile Details */}
                  {isExpanded && profile && (
                    <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1.5px solid var(--border-color-soft)', display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
                      {profile.description && (
                        <div>
                          <p style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', margin: '0 0 4px' }}>About</p>
                          <p style={{ fontSize: '0.85rem', margin: 0, lineHeight: 1.5 }}>{profile.description}</p>
                        </div>
                      )}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        {profile.address && (
                          <div>
                            <p style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', margin: '0 0 4px' }}>Address</p>
                            <p style={{ fontSize: '0.85rem', margin: 0 }}>📍 {profile.address}</p>
                          </div>
                        )}
                        {profile.socialLinks && (
                          <div>
                            <p style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', margin: '0 0 4px' }}>Social Media</p>
                            <p style={{ fontSize: '0.85rem', margin: 0, whiteSpace: 'pre-line' }}>{profile.socialLinks}</p>
                          </div>
                        )}
                      </div>
                      {profile.contactName && <p className="text-sm"><strong>Contact:</strong> {profile.contactName}</p>}
                      {profile.contactPhone && <p className="text-sm"><strong>Mobile:</strong> <a href={`tel:${profile.contactPhone}`}>{profile.contactPhone}</a></p>}
                      {profile.products && <p className="text-sm"><strong>Products:</strong> {profile.products}</p>}
                      {!!profile.productImages?.length && <div className="flex flex-wrap gap-2">{profile.productImages.map(url => <img key={url} src={url} alt={`${profile.shopName} product`} className="h-20 w-20 rounded object-cover" />)}</div>}
                      {profile.boothImage && <img src={profile.boothImage} alt={`${profile.shopName} booth`} className="max-h-48 rounded object-cover" />}
                    </div>
                  )}

                  {(app.plannedProducts || app.setupNeeds?.length || app.setupNotes || app.documentUrl) && <div className="mt-4 space-y-2 border-t pt-3 text-sm">
                    <strong>Event application</strong>
                    {!!app.dates?.length && <p>Requested days: {app.dates.join(', ')}</p>}
                    {app.category && <p>Category: {app.category}</p>}
                    {app.plannedProducts && <p>Products for this event: {app.plannedProducts}</p>}
                    {!!app.setupNeeds?.length && <p>Setup needs: {app.setupNeeds.join(', ')}</p>}
                    {app.setupNotes && <p>Notes: {app.setupNotes}</p>}
                    {app.documentUrl && <a href={app.documentUrl} target="_blank" rel="noopener noreferrer" className="underline">View {app.documentName || 'document'}</a>}
                  </div>}
                  {app.requestedDates && <div className="mt-4 rounded-lg border p-3 text-sm"><strong>Date change request</strong><p>Current: {(app.dates || []).join(', ')}</p><p>Requested: {app.requestedDates.join(', ')}</p><div className="mt-2 flex gap-2"><button disabled={Boolean(pendingId)} className="ph-btn ph-btn-primary" onClick={() => reviewDates(app.id, true)}>Approve dates</button><button disabled={Boolean(pendingId)} className="ph-btn ph-btn-secondary" onClick={() => reviewDates(app.id, false)}>Decline</button></div></div>}
                  {app.status === 'APPROVED' && app.amountDue > 0 && <p className="mt-3 text-sm">Booth fees: ₱{app.amountDue.toLocaleString('en-PH')}{app.balanceDue > 0 && ` · ₱${app.balanceDue.toLocaleString('en-PH')} still due`}</p>}
                  {(app.status === 'PENDING' || app.status === 'WAITLISTED') && <div className="mt-4"><label htmlFor={`decision-${app.id}`} className="ph-label">Decision note (optional)</label><textarea id={`decision-${app.id}`} className="ph-input" maxLength={500} rows={2} placeholder="Reason or next step for this vendor" value={decisionNotes[app.id] ?? app.decisionNote ?? ''} onChange={e => setDecisionNotes(previous => ({ ...previous, [app.id]: e.target.value }))} />{app.status === 'WAITLISTED' && <button type="button" disabled={Boolean(pendingId)} onClick={() => updateStatus(app.id, 'WAITLISTED')} className="ph-btn ph-btn-ghost mt-2">Save waitlist note</button>}</div>}

                  {/* PAYMENT SECTION */}
                  {(app.amountDue > 0 || (app.paymentAmount || 0) > 0) && (
                    <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1.5px solid var(--border-color-soft)' }}>
                      <p style={{ fontSize: '0.75rem', fontWeight: 700, margin: '0 0 4px' }}>Payment status: {app.paymentStatus}</p>
                      {app.balanceDue > 0 && <p className="text-sm" style={{ margin: '0 0 8px' }}>₱{app.balanceDue.toLocaleString('en-PH')} still due</p>}
                      <Link href={`/payments/${app.id}`} className="inline-block text-sm underline">View payment record</Link>
                      {app.paymentStatus === 'UNPAID' && app.balanceDue > 0 && <p className="mt-2 text-sm text-[var(--text-muted)]">No payment proof submitted yet. Ask the vendor to upload it from their Vendor Dashboard.</p>}
                      {app.paymentStatus === 'PENDING' && <p className="mt-2 text-sm text-[var(--text-muted)]">Payment proof submitted. Review it below to verify or reject the payment.</p>}
                      {app.paymentStatus === 'REJECTED' && app.balanceDue > 0 && <p className="mt-2 text-sm text-[var(--text-muted)]">Payment proof was rejected. The vendor can upload it again from their Vendor Dashboard.</p>}
                    </div>
                  )}
                  {app.paymentProof && (
                    <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1.5px solid var(--border-color-soft)' }}>
                      <p style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <CreditCard size={12} /> Payment Proof
                      </p>
                      
                      {/* Image Preview */}
                      <a href={app.paymentProof} target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginBottom: '12px' }}>
                        <img src={app.paymentProof} alt="Payment Proof" style={{ width: '100%', maxWidth: '240px', height: '120px', objectFit: 'cover', borderRadius: '8px', border: '2px solid var(--ph-black)' }} onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
                      </a>

                      {app.paymentStatus === 'PENDING' && (
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button onClick={() => verifyPayment(app.id, 'VERIFIED')} disabled={Boolean(pendingId)} className="ph-btn ph-btn-primary" style={{ padding: '6px 12px', fontSize: '0.75rem', minWidth: 'auto' }}>
                            <CheckCircle size={14} /> Verify
                          </button>
                          <button onClick={() => verifyPayment(app.id, 'REJECTED')} disabled={Boolean(pendingId)} className="ph-btn ph-btn-secondary" style={{ padding: '6px 12px', fontSize: '0.75rem', minWidth: 'auto' }}>
                            <XCircle size={14} /> Reject
                          </button>
                        </div>
                      )}
                      {app.paymentStatus === 'VERIFIED' && (
                        <p style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ph-green)', margin: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <CheckCircle size={14} /> Payment verified
                        </p>
                      )}
                      {app.paymentSubmittedAt && <p className="mt-2 text-sm">Submitted {new Date(app.paymentSubmittedAt).toLocaleString('en-PH')}{app.paymentReference && ` · Reference: ${app.paymentReference}`}</p>}
                      {app.paymentVerifiedAt && <p className="mt-1 text-sm">Verified ₱{(app.paymentAmount ?? app.event.price).toLocaleString('en-PH')} on {new Date(app.paymentVerifiedAt).toLocaleString('en-PH')}</p>}
                      {app.refundStatus && <p className="mt-1 text-sm">Refund: {app.refundStatus === 'PENDING' ? 'Pending' : `₱${(app.refundAmount || 0).toLocaleString('en-PH')} recorded`}</p>}
                      {app.refundStatus === 'PENDING' && <button disabled={Boolean(pendingId)} className="ph-btn ph-btn-secondary mt-2" onClick={() => recordRefund(app.id, Math.max(0, (app.paymentAmount || 0) - (app.refundAmount || 0) - app.amountDue))}>Record refund</button>}
                      {app.paymentStatus === 'REJECTED' && (
                        <p style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ph-magenta-text)', margin: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <XCircle size={14} /> Payment rejected
                        </p>
                      )}
                    </div>
                  )}

                  {/* VENDOR RATING SECTION */}
                  {app.organizerRating ? (
                    <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1.5px solid var(--border-color-soft)' }}>
                      <p style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', margin: '0 0 4px' }}>Your Feedback</p>
                      <p style={{ margin: '0 0 4px', color: 'var(--ph-orange)' }}>{'★'.repeat(app.organizerRating)}{'☆'.repeat(5 - app.organizerRating)}</p>
                      {app.organizerFeedback && <p style={{ fontSize: '0.85rem', margin: 0, color: 'var(--foreground)' }}>{app.organizerFeedback}</p>}
                    </div>
                  ) : canRate ? (
                    <VendorRatingForm onRate={(rating, feedback) => rateVendor(app.id, rating, feedback)} pending={Boolean(pendingId)} />
                  ) : null}

                </div>
              )
            })}
          </div>
        )}

        {/* Pagination */}
        {(page > 1 || hasMore) && (
          <div style={{ display: 'flex', gap: '10px', marginTop: '20px', justifyContent: 'center' }}>
            <button onClick={() => setPage(p => Math.max(p - 1, 1))} disabled={page === 1} className="ph-btn ph-btn-ghost" style={{ fontSize: '0.85rem' }}>← Prev</button>
            <span style={{ display: 'flex', alignItems: 'center', fontWeight: 600, fontSize: '0.85rem' }}>Page {page}</span>
            <button onClick={() => setPage(p => p + 1)} disabled={!hasMore} className="ph-btn ph-btn-ghost" style={{ fontSize: '0.85rem' }}>Next →</button>
          </div>
        )}
      </div>
    </div>
  )
}

function VendorRatingForm({ onRate, pending }: { onRate: (r: number, f: string) => void; pending: boolean }) {
  const [rating, setRating] = useState(0)
  const [feedback, setFeedback] = useState('')

  return (
    <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1.5px solid var(--border-color-soft)' }}>
      <p style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', margin: '0 0 8px' }}>Rate this Vendor</p>
      <div style={{ display: 'flex', gap: '4px', marginBottom: '8px' }}>
        {[1, 2, 3, 4, 5].map(star => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            aria-label={`Rate ${star} out of 5`}
            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: '1.5rem', color: star <= rating ? 'var(--ph-orange)' : 'var(--border-color-soft)' }}
          >
            ★
          </button>
        ))}
      </div>
      <textarea
        className="ph-input"
        placeholder="Optional feedback..."
        value={feedback}
        onChange={e => setFeedback(e.target.value)}
        rows={2}
        style={{ fontSize: '0.8rem', marginBottom: '8px' }}
      />
      <button
        onClick={() => onRate(rating, feedback)}
        disabled={rating === 0 || pending}
        className="ph-btn ph-btn-accent"
        style={{ fontSize: '0.75rem', padding: '6px 12px' }}
      >
        Submit Rating
      </button>
    </div>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { getClientUser } from '@/lib/auth'
import type { AnnouncementView, EventView } from '@/lib/client-types'
import {
  CalendarRange, MapPin, Store, Plus, Users, Send
} from 'lucide-react'

export default function OrganizerDashboard() {
  const router = useRouter()
  const [events, setEvents] = useState<EventView[]>([])
  const [announcementsMap, setAnnouncementsMap] = useState<Record<string, AnnouncementView[]>>({})
  const [announceTitles, setAnnounceTitles] = useState<{ [key: string]: string }>({})
  const [announceContents, setAnnounceContents] = useState<{ [key: string]: string }>({})
  const [collaboratorEmails, setCollaboratorEmails] = useState<{ [key: string]: string }>({})
  const [actionError, setActionError] = useState('')
  const [pendingAction, setPendingAction] = useState('')
  const [feedback, setFeedback] = useState<Record<string, string>>({})
  const [viewerId, setViewerId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getClientUser().then(user => {
      if (!user || user.role !== 'ORGANIZER') { router.push('/login'); return }
      setViewerId(user.userId)
      fetch('/api/events/organizer').then(async r => { if (!r.ok) throw new Error(await r.text()); return r.json() }).then(setEvents).catch(error => setActionError(error.message)).finally(() => setLoading(false))
    })
  }, [router])

  useEffect(() => {
    events.forEach(event => {
      fetch(`/api/announcements/${event.id}`)
        .then(r => r.json())
        .then(data => setAnnouncementsMap(prev => ({ ...prev, [event.id]: data })))
    })
  }, [events])

  const postAnnouncement = async (eventId: string) => {
    const title = announceTitles[eventId] || ''
    const content = announceContents[eventId] || ''
    if (!title || !content) return
    const key = `${eventId}-announcement`
    setPendingAction(key); setActionError(''); setFeedback(p => ({ ...p, [key]: '' }))
    try {
      const res = await fetch('/api/announcements/create', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, eventId })
      })
      if (!res.ok) throw new Error(await res.text())
      setAnnounceTitles(p => ({ ...p, [eventId]: '' }))
      setAnnounceContents(p => ({ ...p, [eventId]: '' }))
      setFeedback(p => ({ ...p, [key]: 'Announcement posted.' }))
      try {
        const list = await fetch(`/api/announcements/${eventId}`)
        if (!list.ok) throw new Error(await list.text())
        const announcements = await list.json()
        setAnnouncementsMap(p => ({ ...p, [eventId]: announcements }))
      } catch {
        setFeedback(p => ({ ...p, [key]: 'Announcement posted. Refresh the page to see it.' }))
      }
    } catch (error) { setFeedback(p => ({ ...p, [key]: `Could not post announcement: ${(error as Error).message}` })) }
    finally { setPendingAction('') }
  }

  const updateEventStatus = async (eventId: string, status: string) => {
    if (status === 'CANCELLED' && !window.confirm('Cancel this event? Vendors will see a cancellation announcement.')) return
    const key = `${eventId}-status`
    setPendingAction(key); setActionError(''); setFeedback(p => ({ ...p, [key]: '' }))
    try {
      const res = await fetch(`/api/events/${eventId}/status`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status })
      })
      if (!res.ok) throw new Error(await res.text())
      setFeedback(p => ({ ...p, [key]: `Event status updated to ${status.toLowerCase()}.` }))
      try {
        const refreshed = await fetch('/api/events/organizer')
        if (!refreshed.ok) throw new Error(await refreshed.text())
        setEvents(await refreshed.json())
      } catch {
        setFeedback(p => ({ ...p, [key]: 'Event status updated. Refresh the page to see it.' }))
      }
    } catch (error) { setFeedback(p => ({ ...p, [key]: `Could not update event status: ${(error as Error).message}` })) }
    finally { setPendingAction('') }
  }

  const addCollaborator = async (eventId: string) => {
    const email = collaboratorEmails[eventId]
    if (!email) return
    const key = `${eventId}-collaborator`
    setPendingAction(key); setActionError(''); setFeedback(p => ({ ...p, [key]: '' }))
    try {
      const res = await fetch(`/api/events/${eventId}/collaborators`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email })
      })
      if (!res.ok) throw new Error(await res.text())
      setCollaboratorEmails(p => ({ ...p, [eventId]: '' }))
      setFeedback(p => ({ ...p, [key]: 'Organizer added.' }))
      try {
        const refreshed = await fetch('/api/events/organizer')
        if (!refreshed.ok) throw new Error(await refreshed.text())
        setEvents(await refreshed.json())
      } catch {
        setFeedback(p => ({ ...p, [key]: 'Organizer added. Refresh the page to see them.' }))
      }
    } catch (error) { setFeedback(p => ({ ...p, [key]: `Could not add organizer: ${(error as Error).message}` })) }
    finally { setPendingAction('') }
  }

  const totalRevenue = events.reduce((sum, e) => {
    if (e.status === 'CANCELLED') return sum
    return sum + (e.applications?.filter(a => a.status === 'APPROVED').reduce((total, application) => total + application.amountDue, 0) || 0)
  }, 0)
  const totalBooths = events.reduce((sum, e) => sum + (e.boothLimit || 0), 0)

  return (
    <div style={{ background: 'var(--background)', minHeight: '100dvh', paddingBottom: '40px', color: 'var(--foreground)' }}>

      {/* ── PAGE HEADER ── */}
      <div style={{
        background: 'var(--ph-dark-panel)',
        padding: '24px 16px 20px',
        borderBottom: '2.5px solid var(--ph-black)',
      }}>
        <div style={{ maxWidth: '1168px', margin: '0 auto' }}>
        <p style={{ color: 'var(--ph-green)', fontWeight: 700, fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '4px' }}>Organizer</p>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.8rem', color: 'var(--on-dark-panel)', margin: '0 0 16px' }}>Command Center</h1>

        {/* Stats Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
          {[
            { value: events.length, label: 'Events', color: 'var(--ph-green)' },
            { value: totalBooths, label: 'Total Booths', color: 'var(--ph-blue)' },
            { value: `₱${totalRevenue.toLocaleString()}`, label: 'Reserved Fees', color: 'var(--ph-orange)' },
          ].map(stat => (
            <div key={stat.label} style={{
              background: 'rgba(216,213,203,0.08)',
              border: '1.5px solid rgba(216,213,203,0.15)',
              borderRadius: '12px',
              padding: '12px',
            }}>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.4rem', color: stat.color }}>{stat.value}</div>
              <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--on-dark-panel)', marginTop: '2px' }}>{stat.label}</div>
            </div>
          ))}
        </div>
        </div>
      </div>

      {/* ── EVENTS LIST ── */}
      <div style={{ padding: '20px 16px', maxWidth: '1200px', margin: '0 auto' }}>
        {actionError && <p role="alert" style={{ color: 'var(--ph-magenta-text)', marginBottom: '12px' }}>{actionError}</p>}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.1rem', margin: 0 }}>Your Events</h2>
          <div className="flex flex-wrap gap-2"><Link href="/dashboard/organizer/profile" className="ph-btn ph-btn-ghost" style={{ fontSize: '0.8rem', padding: '7px 16px' }}>Organizer profile</Link><Link href="/dashboard/organizer/create-event" className="ph-btn ph-btn-primary" style={{ fontSize: '0.8rem', padding: '7px 16px' }}>
            <Plus size={14} /> New Event
          </Link></div>
        </div>

        {loading ? <p>Loading events...</p> : events.length === 0 ? (
          <div className="ph-card" style={{ padding: '32px', textAlign: 'center', background: 'var(--surface)' }}>
            <CalendarRange size={48} strokeWidth={1.5} style={{ opacity: 0.3, margin: '0 auto 12px' }} />
            <p style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem', marginBottom: '8px' }}>No events yet</p>
            <p style={{ fontSize: '0.85rem', opacity: 0.6 }}>Create your first flea market event!</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 350px), 1fr))', gap: '20px' }}>
            {events.map(event => {
              const approvedCount = event.applications?.filter(a => a.status === 'APPROVED').length || 0
              const estRevenue = event.status === 'CANCELLED' ? 0 : event.applications?.filter(a => a.status === 'APPROVED').reduce((total, application) => total + application.amountDue, 0) || 0
              const confirmedRevenue = event.applications?.filter(a => a.status === 'APPROVED').reduce((total, application) => total + application.paymentAmount, 0) || 0

              return (
                <div key={event.id} className="ph-card" style={{ padding: '0', overflow: 'hidden', background: 'var(--surface)' }}>

                  {/* Event banner/image */}
                  {event.imageUrl && (
                    <img src={event.imageUrl} alt={event.title}
                      style={{ width: '100%', height: '140px', objectFit: 'cover', borderBottom: '2px solid var(--ph-black)' }}
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                    />
                  )}

                  <div style={{ padding: '16px' }}>
                    {/* Title & Date */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '8px' }}>
                      <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.1rem', margin: 0, lineHeight: 1.2, flex: '1 1 160px', minWidth: 0, overflowWrap: 'anywhere' }}>{event.title}</h2>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span className="ph-badge ph-badge-green" style={{ flexShrink: 0 }}>
                          {event.date ? new Date(event.date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) : 'Date not set'}
                        </span>
                        <select
                          aria-label={`Status for ${event.title}`}
                          disabled={event.status === 'CANCELLED' || Boolean(pendingAction)}
                          value={event.status}
                          onChange={e => updateEventStatus(event.id, e.target.value)}
                          className="ph-input"
                          style={{
                            padding: '2px 8px', fontSize: '0.7rem', width: 'auto', fontWeight: 700, borderRadius: '999px',
                            background: event.status === 'PUBLISHED' ? 'var(--ph-green)' : event.status === 'CLOSED' ? 'var(--ph-magenta)' : 'var(--ph-yellow)',
                            color: event.status === 'CLOSED' ? 'var(--on-magenta)' : 'var(--ph-ink)'
                          }}
                        >
                          <option value="DRAFT">DRAFT</option>
                          <option value="PUBLISHED">PUBLISHED</option>
                          <option value="CLOSED">CLOSED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                      </div>
                    </div>
                    <div aria-live="polite" className="text-sm">
                      {pendingAction === `${event.id}-status` && <p>Updating event status…</p>}
                      {feedback[`${event.id}-status`] && <p>{feedback[`${event.id}-status`]}</p>}
                    </div>

                    {/* Meta */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                      {event.address && <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}><MapPin size={10} style={{ display: 'inline', marginRight: 2 }} /> {event.address}</span>}
                      {event.startTime && <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>⏰ {event.startTime}{event.endTime ? `–${event.endTime}` : ''}</span>}
                      {event.boothLimit > 0 && <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}><Store size={10} style={{ display: 'inline', marginRight: 2 }} /> {event.boothLimit} booths · default ₱{event.price}{event.floorPlanUrl ? '/day' : ''}</span>}
                      {event.durationDays > 1 && <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>📆 {event.durationDays} days</span>}
                    </div>

                    {/* Revenue summary */}
                    <div style={{
                      background: 'var(--surface-alt)',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      marginBottom: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px'
                    }}>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', margin: '0 0 2px' }}>Applications</p>
                        <p style={{ fontWeight: 800, fontSize: '0.9rem', margin: 0 }}>{approvedCount} / {event._count?.applications || 0}</p>
                      </div>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', margin: '0 0 2px' }}>Reserved Fees</p>
                        <p style={{ fontWeight: 800, fontSize: '0.9rem', margin: 0, color: 'var(--ph-orange)' }}>₱{estRevenue.toLocaleString()}</p>
                      </div>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', margin: '0 0 2px' }}>Verified Payments</p>
                        <p style={{ fontWeight: 800, fontSize: '0.9rem', margin: 0, color: 'var(--ph-green)' }}>₱{confirmedRevenue.toLocaleString()}</p>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
                      <Link href={`/dashboard/organizer/applications/${event.id}`} className="ph-btn ph-btn-secondary" style={{ fontSize: '0.8rem', padding: '7px 14px' }}>
                        <Users size={14} /> Applications
                      </Link>
                      {event.date && event.boothLimit > 0 && <Link href={`/dashboard/organizer/booths/${event.id}`} className="ph-btn ph-btn-primary" style={{ fontSize: '0.8rem', padding: '7px 14px' }}>
                        <Store size={14} /> Booths
                      </Link>}
                      {event.status !== 'CANCELLED' && (
                        <Link href={`/dashboard/organizer/events/${event.id}/edit`} className="ph-btn ph-btn-ghost" style={{ fontSize: '0.8rem', padding: '7px 14px' }}>Edit</Link>
                      )}
                      {event.status === 'PUBLISHED' && <Link href={`/events/${event.id}`} className="ph-btn ph-btn-ghost" style={{ fontSize: '0.8rem', padding: '7px 14px' }}>View public page</Link>}
                      <Link href={`/dashboard/organizer/create-event?copyFrom=${event.id}`} className="ph-btn ph-btn-ghost" style={{ fontSize: '0.8rem', padding: '7px 14px' }}>Duplicate</Link>
                    </div>

                    {/* Announcement form */}
                    <div style={{
                      background: 'var(--surface-alt)',
                      border: '1.5px dashed var(--border-color-soft)',
                      borderRadius: '10px',
                      padding: '12px',
                    }}>
                      <label htmlFor={`announcement-title-${event.id}`} className="ph-label">Announcement title</label>
                      <input
                        id={`announcement-title-${event.id}`}
                        name={`announcement-title-${event.id}`}
                        className="ph-input"
                        placeholder="Title"
                        value={announceTitles[event.id] || ''}
                        onChange={e => { setFeedback(p => ({ ...p, [`${event.id}-announcement`]: '' })); setAnnounceTitles(p => ({ ...p, [event.id]: e.target.value })) }}
                        style={{ marginBottom: '6px', fontSize: '0.85rem' }}
                      />
                      <label htmlFor={`announcement-content-${event.id}`} className="ph-label">Message to vendors</label>
                      <textarea
                        id={`announcement-content-${event.id}`}
                        name={`announcement-content-${event.id}`}
                        className="ph-input"
                        placeholder="Message to vendors..."
                        value={announceContents[event.id] || ''}
                        onChange={e => { setFeedback(p => ({ ...p, [`${event.id}-announcement`]: '' })); setAnnounceContents(p => ({ ...p, [event.id]: e.target.value })) }}
                        rows={2}
                        style={{ marginBottom: '8px', fontSize: '0.85rem', resize: 'none' }}
                      />
                      <button onClick={() => postAnnouncement(event.id)} disabled={Boolean(pendingAction) || !announceTitles[event.id]?.trim() || !announceContents[event.id]?.trim()} className="ph-btn ph-btn-accent" style={{ fontSize: '0.8rem', padding: '7px 16px' }}>
                        <Send size={14} aria-hidden="true" /> {pendingAction === `${event.id}-announcement` ? 'Posting…' : 'Post announcement'}
                      </button>
                      <div aria-live="polite" className="mt-2 text-sm">{feedback[`${event.id}-announcement`] && <p>{feedback[`${event.id}-announcement`]}</p>}</div>
                    </div>

                    {/* Announcement list */}
                    {(announcementsMap[event.id]?.length ?? 0) > 0 && (
                      <div style={{ marginTop: '12px', marginBottom: '14px' }}>
                        {announcementsMap[event.id].map(a => (
                          <div key={a.id} style={{
                            borderLeft: '3px solid var(--ph-magenta)',
                            paddingLeft: '10px',
                            marginBottom: '8px',
                          }}>
                            <p style={{ fontWeight: 700, fontSize: '0.85rem', margin: '0 0 2px' }}>{a.title}</p>
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>{a.content}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Collaborators section */}
                    <div style={{
                      background: 'var(--surface-alt)',
                      borderRadius: '10px',
                      padding: '12px',
                    }}>
                      <p style={{ fontWeight: 700, fontSize: '0.75rem', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '8px', color: 'var(--text-muted)' }}>Co-Organizers</p>
                      
                      {event.collaborators && event.collaborators.length > 0 && (
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '8px' }}>
                          {event.collaborators.map(c => (
                            <span key={c.id} style={{ fontSize: '0.75rem', background: 'var(--border-color-soft)', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>
                              {c.name}
                            </span>
                          ))}
                        </div>
                      )}

                      {event.organizerId === viewerId && <div className="flex flex-col gap-2 sm:flex-row">
                        <label htmlFor={`collaborator-${event.id}`} className="sr-only">Organizer email</label>
                        <input
                          id={`collaborator-${event.id}`}
                          name={`collaborator-${event.id}`}
                          type="email"
                          className="ph-input"
                          placeholder="Organizer email..."
                          value={collaboratorEmails[event.id] || ''}
                          onChange={e => { setFeedback(p => ({ ...p, [`${event.id}-collaborator`]: '' })); setCollaboratorEmails(p => ({ ...p, [event.id]: e.target.value })) }}
                          style={{ fontSize: '0.8rem', padding: '6px 10px' }}
                        />
                        <button onClick={() => addCollaborator(event.id)} disabled={Boolean(pendingAction) || !collaboratorEmails[event.id]?.trim()} className="ph-btn ph-btn-ghost" style={{ fontSize: '0.75rem', padding: '6px 12px' }}>
                          {pendingAction === `${event.id}-collaborator` ? 'Adding…' : 'Add organizer'}
                        </button>
                      </div>}
                      <div aria-live="polite" className="mt-2 text-sm">{feedback[`${event.id}-collaborator`] && <p>{feedback[`${event.id}-collaborator`]}</p>}</div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { getClientUser } from '@/lib/auth'
import { uploadImage } from '@/lib/upload-image'

export default function EventForm({ eventId, copyFrom }: { eventId?: string; copyFrom?: string }) {
  const router = useRouter()
  const editingId = eventId || null
  const sourceId = editingId || copyFrom
  const [error, setError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploadingPlan, setUploadingPlan] = useState(false)
  const [loading, setLoading] = useState(Boolean(sourceId))
  const [loadFailed, setLoadFailed] = useState(false)
  const [isDraft, setIsDraft] = useState(!editingId)
  const [canChangeBoothLimit, setCanChangeBoothLimit] = useState(!editingId)
  const [form, setForm] = useState({
    title: '',
    description: '',
    date: '',
    startTime: '',
    endTime: '',
    durationDays: 1,
    boothLimit: 0,
    price: 0,
    address: '',
    imageUrl: '',
    floorPlanUrl: '',
    applicationDeadline: '', decisionDate: '', paymentDeadline: '',
    inclusions: '', setupTime: '', packDownTime: '',
    allowedProducts: '', restrictedProducts: '', eligibleCategories: [] as string[], paymentDetails: '', cancellationPolicy: '', venueInstructions: '', requiredDocumentLabel: ''
  })

  useEffect(() => {
    if (!sourceId) return
    fetch('/api/events/organizer').then(async res => {
      if (!res.ok) throw new Error(await res.text())
      return res.json()
    }).then(events => {
      const event = events.find((item: { id: string }) => item.id === sourceId)
      if (!event) throw new Error('Event not found')
      if (editingId) {
        setIsDraft(event.status === 'DRAFT')
        setCanChangeBoothLimit(event.status === 'DRAFT' && !event._count?.applications)
      }
      setForm({ title: event.title, description: event.description || '', date: editingId ? event.date?.slice(0, 10) || '' : '', startTime: event.startTime || '', endTime: event.endTime || '', durationDays: event.durationDays || 1, boothLimit: event.boothLimit, price: event.price, address: event.address || '', imageUrl: event.imageUrl || '', floorPlanUrl: event.floorPlanUrl || '', applicationDeadline: editingId ? event.applicationDeadline || '' : '', decisionDate: editingId ? event.decisionDate || '' : '', paymentDeadline: editingId ? event.paymentDeadline || '' : '', inclusions: event.inclusions || '', setupTime: event.setupTime || '', packDownTime: event.packDownTime || '', allowedProducts: event.allowedProducts || '', restrictedProducts: event.restrictedProducts || '', eligibleCategories: event.eligibleCategories || [], paymentDetails: event.paymentDetails || '', cancellationPolicy: event.cancellationPolicy || '', venueInstructions: event.venueInstructions || '', requiredDocumentLabel: event.requiredDocumentLabel || '' })
    }).catch(err => { setError(err.message); setLoadFailed(true) }).finally(() => setLoading(false))
  }, [sourceId, editingId])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaveError('')

    if (!form.title.trim()) return setSaveError('Enter an event title.')
    if (!isDraft && !form.date) return setSaveError('Select a start date.')
    if (!isDraft && (!form.boothLimit || Number(form.boothLimit) <= 0)) return setSaveError('Enter a booth limit greater than 0.')
    if (Number(form.price) < 0) return setSaveError('Enter a booth fee of 0 or more.')

    const user = await getClientUser()
    if (!user || user.role !== 'ORGANIZER') return setSaveError('Sign in as an organizer to save this event.')

    setSaving(true)
    try {
      const res = await fetch(editingId ? `/api/events/${editingId}` : '/api/events/create', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          ...(copyFrom && !editingId ? { copyFrom } : {}),
          boothLimit: Number(form.boothLimit),
          price: Number(form.price),
          durationDays: Number(form.durationDays),
        })
      })

      if (res.ok) router.push('/dashboard/organizer')
      else setSaveError(await res.text())
    } catch {
      setSaveError('Could not save event. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen px-4 py-6 sm:py-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h1 className="text-xl sm:text-2xl font-bold">{editingId ? 'Edit Event' : copyFrom ? 'Duplicate Event' : 'Create Event'}</h1>
          <Link href="/dashboard/organizer" className="shrink-0 text-sm text-[var(--text-muted)] hover:text-[var(--foreground)]">
            &larr; Back
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="bg-[var(--surface)] rounded-xl shadow p-4 sm:p-6 space-y-5">
          {error && <p role="alert" className="text-[var(--ph-magenta-text)]">{error}</p>}

          {/* Event Image preview */}
          {form.imageUrl && (
            <div className="rounded-lg overflow-hidden border border-[var(--border-color-soft)]">
              <img
                src={form.imageUrl}
                alt="Event banner"
                className="w-full h-48 object-cover"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
              />
            </div>
          )}

          {/* Basic Info */}
          <div>
            <label htmlFor="title" className="block text-sm font-medium mb-1">Event Title <span className="text-red-500">*</span></label>
            <input id="title" name="title" required value={form.title} onChange={handleChange} placeholder="e.g. Pop Hop Flea Market Vol. 3"
              className="ph-input" />
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium mb-1">Description</label>
            <textarea id="description" name="description" value={form.description} onChange={handleChange} rows={3}
              placeholder="Describe your event for vendors..."
              className="ph-input" />
          </div>

          <div>
            <label htmlFor="imageUrl" className="block text-sm font-medium mb-1">Promo Image / Ad URL</label>
            <input id="imageUrl" type="url" name="imageUrl" value={form.imageUrl} onChange={handleChange}
              placeholder="https://... (paste a link to your poster or banner)"
              className="ph-input" />
          </div>

          <div>
            <label htmlFor="floorPlanFile" className="block text-sm font-medium mb-1">Venue floor plan (optional)</label>
            <input id="floorPlanFile" type="file" accept="image/png,image/jpeg,image/webp" className="ph-input" disabled={uploadingPlan} onChange={async event => {
              const file = event.target.files?.[0]
              if (!file) return
              setUploadingPlan(true); setError('')
              try { const floorPlanUrl = await uploadImage(file); setForm(previous => ({ ...previous, floorPlanUrl })) }
              catch (error) { setError(error instanceof Error ? error.message : 'Could not upload floor plan') }
              finally { setUploadingPlan(false) }
            }} />
            {uploadingPlan && <p role="status" className="mt-1 text-sm">Uploading floor plan…</p>}
            {form.floorPlanUrl && <img src={form.floorPlanUrl} alt="Uploaded venue floor plan" className="mt-3 max-h-56 w-full rounded-lg border object-contain" />}
            <p className="mt-1 text-xs text-[var(--text-muted)]">After saving, place booth numbers on this image from the booth map.</p>
          </div>

          {/* Location */}
          <div>
            <label htmlFor="address" className="block text-sm font-medium mb-1">Google Maps Address</label>
            <input id="address" type="text" name="address" value={form.address} onChange={handleChange}
              placeholder="e.g. SM City Clark, Angeles City, Pampanga"
              className="ph-input" />
            <p className="text-xs text-[var(--text-muted)] mt-1">Paste the place name exactly as it appears on Google Maps</p>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="date" className="block text-sm font-medium mb-1">Start Date {!isDraft && <span className="text-red-500">*</span>}</label>
              <input id="date" type="date" name="date" required={!isDraft} value={form.date} onChange={handleChange}
                className="ph-input" />
            </div>
            <div>
              <label htmlFor="durationDays" className="block text-sm font-medium mb-1">Duration (Days)</label>
              <input id="durationDays" type="number" name="durationDays" value={form.durationDays} onChange={handleChange}
                min={1} placeholder="1"
                className="ph-input" />
            </div>
          </div>

          <h2 className="text-lg font-bold">Applications and booth details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[{ name: 'applicationDeadline', label: 'Application deadline' }, { name: 'decisionDate', label: 'Expected decision date' }, { name: 'paymentDeadline', label: 'Payment deadline' }].map(field => <div key={field.name}><label htmlFor={field.name} className="block text-sm font-medium mb-1">{field.label}</label><input id={field.name} name={field.name} type="date" value={String(form[field.name as keyof typeof form])} onChange={handleChange} className="ph-input" /></div>)}
          </div>
          {form.paymentDeadline && <p className="text-sm text-[var(--text-muted)]">Approved vendors will be reminded two days before and on this deadline. Unpaid reservations are released the next day.</p>}
          <div><label htmlFor="inclusions" className="block text-sm font-medium mb-1">Booth inclusions</label><input id="inclusions" name="inclusions" value={form.inclusions} onChange={handleChange} placeholder="Tables, chairs, tent, electricity..." className="ph-input" /></div>
          <div><p className="mb-2 text-sm font-medium">Eligible product categories (leave empty for all)</p><div className="flex flex-wrap gap-2">{['Thrift', 'Food', 'Handmade', 'Accessories', 'Plants', 'Art', 'Vintage', 'Other'].map(category => <button key={category} type="button" aria-pressed={form.eligibleCategories.includes(category)} onClick={() => setForm(previous => ({ ...previous, eligibleCategories: previous.eligibleCategories.includes(category) ? previous.eligibleCategories.filter(item => item !== category) : [...previous.eligibleCategories, category] }))} className={`rounded-lg border px-3 py-2 text-sm ${form.eligibleCategories.includes(category) ? 'border-[var(--ph-ink)] bg-[var(--category-selected)] text-[var(--ph-ink)]' : 'border-[var(--border-color-soft)]'}`}>{category}</button>)}</div></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label htmlFor="setupTime" className="block text-sm font-medium mb-1">Vendor setup time</label><input id="setupTime" name="setupTime" type="time" value={form.setupTime} onChange={handleChange} className="ph-input" /></div>
            <div><label htmlFor="packDownTime" className="block text-sm font-medium mb-1">Pack-down time</label><input id="packDownTime" name="packDownTime" type="time" value={form.packDownTime} onChange={handleChange} className="ph-input" /></div>
          </div>
          {[{ name: 'allowedProducts', label: 'Allowed products' }, { name: 'restrictedProducts', label: 'Restricted products' }, { name: 'requiredDocumentLabel', label: 'Required document (only if applicable)', placeholder: 'For example: food permit' }, { name: 'paymentDetails', label: 'Payment instructions', placeholder: 'How and where approved vendors should pay' }, { name: 'cancellationPolicy', label: 'Cancellation and refund terms' }, { name: 'venueInstructions', label: 'Venue, unloading, and parking instructions' }].map(field => <div key={field.name}><label htmlFor={field.name} className="block text-sm font-medium mb-1">{field.label}</label><textarea id={field.name} name={field.name} rows={field.name === 'requiredDocumentLabel' ? 1 : 2} value={String(form[field.name as keyof typeof form])} onChange={handleChange} placeholder={field.placeholder} className="ph-input" /></div>)}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="startTime" className="block text-sm font-medium mb-1">Start Time</label>
              <input id="startTime" type="time" name="startTime" value={form.startTime} onChange={handleChange}
                className="ph-input" />
            </div>
            <div>
              <label htmlFor="endTime" className="block text-sm font-medium mb-1">End Time</label>
              <input id="endTime" type="time" name="endTime" value={form.endTime} onChange={handleChange}
                className="ph-input" />
            </div>
          </div>

          {/* Booth Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="boothLimit" className="block text-sm font-medium mb-1">Booth Limit {!isDraft && <span className="text-red-500">*</span>}</label>
              <input id="boothLimit" type="number" name="boothLimit" min={1} required={!isDraft} value={form.boothLimit || ''} onChange={handleChange} disabled={!canChangeBoothLimit}
                placeholder="e.g. 20"
                className="ph-input" />
            </div>
            <div>
              <label htmlFor="price" className="block text-sm font-medium mb-1">Default booth fee (₱)</label>
              <input id="price" type="number" name="price" value={form.price || ''} onChange={handleChange} min={0} step="0.01"
                placeholder="e.g. 500"
                className="ph-input" />
              <p className="mt-1 text-xs text-[var(--text-muted)]">With a floor plan, fees are charged per reserved day. Otherwise, this is the fee for the application.</p>
            </div>
          </div>

          {saveError && <p role="alert" className="text-[var(--ph-magenta-text)]">{saveError}</p>}
          {isDraft && <p className="text-sm text-[var(--text-muted)]">Save now and finish the details later. Add a start date and booth limit before publishing from your dashboard.</p>}
          <button type="submit" disabled={saving || loading || loadFailed || uploadingPlan}
            className="w-full bg-[var(--ph-green)] text-[var(--ph-ink)] hover:brightness-95 font-semibold py-2.5 rounded-lg transition-colors">
            {loading ? 'Loading event…' : saving ? 'Saving…' : uploadingPlan ? 'Uploading floor plan…' : isDraft ? 'Save draft' : 'Save Event'}
          </button>
        </form>
      </div>
    </div>
  )
}

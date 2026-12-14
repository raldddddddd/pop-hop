'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Store, User, ArrowLeft, Loader2, Check } from 'lucide-react'
import type { EventView } from '@/lib/client-types'
import type { BoothCategory } from '@/lib/local-store'
import { eventDays } from '@/lib/event-time'
import BoothFloorPlan from '@/components/BoothFloorPlan'

type Booth = {
  id: string
  number: number
  vendorId: string | null
  vendor: { id: string; name: string } | null
  checkedInAt?: string | null
  x?: number
  y?: number
  type?: string
  price?: number
  categoryId?: string
  width?: number
  depth?: number
  widthOverride: number | null
  depthOverride: number | null
  details?: string
}

type Application = {
  id: string
  status: string
  userId: string
  user: { id: string; name: string; vendorProfile?: { productType?: string } | null }
  booth: { id: string; number: number } | null
  dates?: string[]
  bookings?: { date: string; number: number }[]
}

export default function BoothGridPage() {
  const { eventId } = useParams()
  const [booths, setBooths] = useState<Booth[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [selected, setSelected] = useState<Booth | null>(null)
  const [assigning, setAssigning] = useState(false)
  const [loading, setLoading] = useState(true)
  const [eventTitle, setEventTitle] = useState('')
  const [floorPlanUrl, setFloorPlanUrl] = useState('')
  const [eventPrice, setEventPrice] = useState(0)
  const [selectedForPlacement, setSelectedForPlacement] = useState('')
  const [positionX, setPositionX] = useState('')
  const [positionY, setPositionY] = useState('')
  const [boothType, setBoothType] = useState('')
  const [boothCategoryId, setBoothCategoryId] = useState('')
  const [boothPrice, setBoothPrice] = useState('')
  const [boothWidth, setBoothWidth] = useState('')
  const [boothDepth, setBoothDepth] = useState('')
  const [boothDetails, setBoothDetails] = useState('')
  const [days, setDays] = useState<string[]>([])
  const [date, setDate] = useState('')
  const [draggedVendor, setDraggedVendor] = useState<string | null>(null)
  const [dragTarget, setDragTarget] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [layoutAction, setLayoutAction] = useState<'position' | 'details' | null>(null)
  const [layoutMessage, setLayoutMessage] = useState('')
  const [layoutError, setLayoutError] = useState('')
  const [categories, setCategories] = useState<BoothCategory[]>([])
  const [editingCategoryId, setEditingCategoryId] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [categoryWidth, setCategoryWidth] = useState('')
  const [categoryDepth, setCategoryDepth] = useState('')
  const [rangeCategoryId, setRangeCategoryId] = useState('')
  const [rangeFrom, setRangeFrom] = useState('1')
  const [rangeTo, setRangeTo] = useState('')
  const [categoryBusy, setCategoryBusy] = useState(false)
  const [categoryError, setCategoryError] = useState('')
  const [categoryMessage, setCategoryMessage] = useState('')

  const fetchData = useCallback(async () => {
    try {
      const [boothsRes, appsRes] = await Promise.all([
        fetch(`/api/booths/${eventId}${date ? `?date=${date}` : ''}`).then(async r => { if (!r.ok) throw new Error(await r.text()); return r.json() }),
        fetch(`/api/applications/event/${eventId}?all=1`).then(async r => { if (!r.ok) throw new Error(await r.text()); return r.json() }),
      ])
      setBooths(boothsRes.sort((a: Booth, b: Booth) => a.number - b.number))
      setRangeTo(current => current || String(boothsRes.length))
      setApplications(appsRes.data || [])
    } catch (error) { setActionError(error instanceof Error ? error.message : 'Could not load booths') }
    finally { setLoading(false) }
  }, [eventId, date])

  useEffect(() => {
    const timeout = setTimeout(fetchData, 0)
    fetch('/api/events/organizer')
      .then(r => r.json())
      .then((events: EventView[]) => {
        const ev = events.find(e => e.id === eventId)
        if (ev) { setEventTitle(ev.title); setFloorPlanUrl(ev.floorPlanUrl || ''); setEventPrice(ev.price); setCategories(ev.boothCategories || []); setDays(eventDays(ev)); setDate(current => current || eventDays(ev)[0]) }
      })
    return () => clearTimeout(timeout)
  }, [eventId, fetchData])

  const approvedVendors = applications.filter(a => a.status === 'APPROVED' && (!date || !a.dates || a.dates.includes(date)) && !a.bookings?.some(booking => booking.date === date))
  const pendingApps = applications.filter(a => a.status === 'PENDING')
  const waitlistedApps = applications.filter(a => a.status === 'WAITLISTED')

  const assign = async (boothId: string, vendorId: string) => {
    setAssigning(true)
    const res = await fetch('/api/booths/assign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ boothId, vendorId, date }),
    })
    setAssigning(false)
    if (res.ok) {
      setSelected(null)
      await fetchData()
    } else {
      setActionError(await res.text())
    }
  }

  const unassign = async (boothId: string) => {
    if (!window.confirm('Remove this vendor from the booth?')) return
    setAssigning(true)
    const res = await fetch('/api/booths/assign', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ boothId, date }) })
    setAssigning(false)
    if (!res.ok) { setActionError(await res.text()); return }
    setSelected(null)
    await fetchData()
  }

  const checkIn = async (boothId: string, checkedIn: boolean) => {
    setAssigning(true)
    const res = await fetch('/api/booths/check-in', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ boothId, date, checkedIn }) })
    setAssigning(false)
    if (!res.ok) return setActionError(await res.text())
    setSelected(null)
    await fetchData()
  }

  const choosePlacement = (booth: Booth) => {
    setLayoutMessage(''); setLayoutError('')
    setSelectedForPlacement(booth.id)
    setPositionX(booth.x === undefined ? '' : String(booth.x))
    setPositionY(booth.y === undefined ? '' : String(booth.y))
    setBoothCategoryId(booth.categoryId || '')
    setBoothType(booth.categoryId ? '' : booth.type || '')
    setBoothPrice(String(booth.price ?? eventPrice))
    setBoothWidth(booth.widthOverride === null ? '' : String(booth.widthOverride))
    setBoothDepth(booth.depthOverride === null ? '' : String(booth.depthOverride))
    setBoothDetails(booth.details || '')
  }

  const saveDetails = async () => {
    if (!selectedForPlacement) return
    if ((boothWidth === '') !== (boothDepth === '')) { setLayoutError('Enter both width and depth, or leave both blank.'); return }
    setAssigning(true); setLayoutAction('details'); setLayoutError(''); setLayoutMessage('')
    try {
      const res = await fetch('/api/booths/layout', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ boothId: selectedForPlacement, type: boothType, categoryId: boothCategoryId || null, price: floorPlanUrl ? Number(boothPrice) : eventPrice, width: boothWidth === '' ? null : Number(boothWidth), depth: boothDepth === '' ? null : Number(boothDepth), details: boothDetails }) })
      if (!res.ok) throw new Error(await res.text())
      await fetchData()
      setLayoutMessage('Booth details saved.')
    } catch (error) { setLayoutError((error as Error).message) }
    finally { setAssigning(false); setLayoutAction(null) }
  }

  const saveCategory = async (formEvent: React.FormEvent) => {
    formEvent.preventDefault()
    setCategoryBusy(true); setCategoryError(''); setCategoryMessage('')
    try {
      const res = await fetch('/api/booths/categories', { method: editingCategoryId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ eventId, categoryId: editingCategoryId, name: categoryName, width: Number(categoryWidth), depth: Number(categoryDepth) }) })
      if (!res.ok) throw new Error(await res.text())
      const category = await res.json() as BoothCategory
      setCategories(previous => editingCategoryId ? previous.map(item => item.id === category.id ? category : item) : [...previous, category])
      if (!editingCategoryId) setRangeCategoryId(category.id)
      setEditingCategoryId(''); setCategoryName(''); setCategoryWidth(''); setCategoryDepth('')
      await fetchData()
      setCategoryMessage('Category saved.')
    } catch (error) { setCategoryError((error as Error).message) }
    finally { setCategoryBusy(false) }
  }

  const deleteCategory = async (category: BoothCategory) => {
    if (!window.confirm(`Delete ${category.name}? Its booths will keep their current dimensions.`)) return
    setCategoryBusy(true); setCategoryError(''); setCategoryMessage('')
    try {
      const res = await fetch('/api/booths/categories', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ eventId, categoryId: category.id }) })
      if (!res.ok) throw new Error(await res.text())
      setCategories(previous => previous.filter(item => item.id !== category.id))
      setSelectedForPlacement('')
      if (editingCategoryId === category.id) { setEditingCategoryId(''); setCategoryName(''); setCategoryWidth(''); setCategoryDepth('') }
      if (rangeCategoryId === category.id) setRangeCategoryId('')
      await fetchData()
      setCategoryMessage('Category deleted. Booth sizes were retained.')
    } catch (error) { setCategoryError((error as Error).message) }
    finally { setCategoryBusy(false) }
  }

  const assignCategory = async (formEvent: React.FormEvent) => {
    formEvent.preventDefault()
    setCategoryBusy(true); setCategoryError(''); setCategoryMessage('')
    try {
      const res = await fetch('/api/booths/categories', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ eventId, categoryId: rangeCategoryId, from: Number(rangeFrom), to: Number(rangeTo) }) })
      if (!res.ok) throw new Error(await res.text())
      const { count } = await res.json() as { count: number }
      setSelectedForPlacement('')
      await fetchData()
      setCategoryMessage(`Updated ${count} booth${count === 1 ? '' : 's'}.`)
    } catch (error) { setCategoryError((error as Error).message) }
    finally { setCategoryBusy(false) }
  }

  const savePosition = async (x: number | null, y: number | null) => {
    if (!selectedForPlacement) return
    setAssigning(true); setLayoutAction('position'); setLayoutError(''); setLayoutMessage('')
    try {
      const res = await fetch('/api/booths/layout', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ boothId: selectedForPlacement, x, y }) })
      if (!res.ok) throw new Error(await res.text())
      setPositionX(x === null ? '' : String(x))
      setPositionY(y === null ? '' : String(y))
      await fetchData()
      setLayoutMessage(x === null ? 'Booth position cleared.' : 'Booth position saved.')
    } catch (error) { setLayoutError((error as Error).message) }
    finally { setAssigning(false); setLayoutAction(null) }
  }

  const getBoothState = (booth: Booth): 'empty' | 'assigned' | 'pending' => {
    if (booth.vendorId) return 'assigned'
    if (pendingApps.length > 0) return 'pending'
    return 'empty'
  }

  const boothColors = {
    empty:    { bg: 'var(--ph-green)',   border: 'var(--ph-black)', label: 'var(--ph-ink)' },
    assigned: { bg: 'var(--ph-magenta)', border: 'var(--ph-black)', label: 'var(--on-magenta)' },
    pending:  { bg: 'var(--ph-yellow)',  border: 'var(--ph-black)', label: 'var(--ph-ink)' },
  }

  const stats = {
    total:    booths.length,
    assigned: booths.filter(b => b.vendorId).length,
    empty:    booths.filter(b => !b.vendorId).length,
  }

  const handleDragStart = (e: React.DragEvent, vendorId: string) => {
    setDraggedVendor(vendorId)
    e.dataTransfer.setData('text/plain', vendorId)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e: React.DragEvent, boothId: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dragTarget !== boothId) setDragTarget(boothId)
  }

  const handleDragLeave = () => {
    setDragTarget(null)
  }

  const handleDrop = async (e: React.DragEvent, boothId: string) => {
    e.preventDefault()
    setDragTarget(null)
    const vendorId = e.dataTransfer.getData('text/plain')
    if (vendorId && boothId) {
      await assign(boothId, vendorId)
    }
    setDraggedVendor(null)
  }

  return (
    <div style={{ background: 'var(--background)', minHeight: '100dvh', paddingBottom: '60px', color: 'var(--foreground)' }}>

      {/* ── HEADER ── */}
      <div style={{
        background: 'var(--ph-dark-panel)',
        padding: '24px 16px 20px',
        borderBottom: '2.5px solid var(--ph-black)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <div>
          <p style={{ color: 'var(--ph-yellow)', fontWeight: 700, fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', margin: '0 0 4px' }}>
            Booth Grid
          </p>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', color: 'var(--on-dark-panel)', margin: 0 }}>
            {eventTitle || 'Event Booths'}
          </h1>
        </div>
        <Link href="/dashboard/organizer" className="ph-btn ph-btn-ghost" style={{ fontSize: '0.8rem', padding: '6px 12px' }}>
          <ArrowLeft size={14} /> Back
        </Link>
      </div>

      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-3 px-4 pt-5"><label htmlFor="boothDay" className="text-sm font-semibold">Market day</label><select id="boothDay" className="ph-input w-auto" value={date} onChange={e => { setDate(e.target.value); setSelected(null) }}>{days.map(day => <option key={day} value={day}>{day}</option>)}</select><a className="ph-btn ph-btn-secondary" href={`/api/events/${eventId}/export`}>Export CSV</a></div>
      {actionError && <p role="alert" className="mx-auto max-w-[1200px] px-4 pt-3 text-[var(--ph-magenta-text)]">{actionError}</p>}
      <section className="mx-auto max-w-[1200px] px-4 pt-5">
        <h2 className="text-xl font-bold">Booth categories</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">Set a size once, then apply it to a range of booths. Individual booth sizes can be adjusted below.</p>
        {categories.length > 0 && <ul className="mt-3 space-y-2">{categories.map(category => <li key={category.id} className="flex flex-wrap items-center gap-3 text-sm"><span className="min-w-0 flex-1"><strong>{category.name}</strong> · {category.width} × {category.depth} m · {booths.filter(booth => booth.categoryId === category.id).length} booths</span><button type="button" className="underline" disabled={categoryBusy} onClick={() => { setEditingCategoryId(category.id); setCategoryName(category.name); setCategoryWidth(String(category.width)); setCategoryDepth(String(category.depth)); setCategoryError(''); setCategoryMessage('') }}>Edit</button><button type="button" className="underline" disabled={categoryBusy} onClick={() => deleteCategory(category)}>Delete</button></li>)}</ul>}
        <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={saveCategory}>
          <div><label htmlFor="categoryName" className="ph-label">Category name</label><input id="categoryName" className="ph-input" required maxLength={50} value={categoryName} onChange={event => setCategoryName(event.target.value)} placeholder="Standard, corner, large" /></div>
          <div className="w-28"><label htmlFor="categoryWidth" className="ph-label">Width (m)</label><input id="categoryWidth" className="ph-input" required type="number" min="0.1" max="100" step="any" value={categoryWidth} onChange={event => setCategoryWidth(event.target.value)} /></div>
          <div className="w-28"><label htmlFor="categoryDepth" className="ph-label">Depth (m)</label><input id="categoryDepth" className="ph-input" required type="number" min="0.1" max="100" step="any" value={categoryDepth} onChange={event => setCategoryDepth(event.target.value)} /></div>
          <button className="ph-btn ph-btn-secondary" disabled={categoryBusy} type="submit">{editingCategoryId ? 'Save category' : 'Add category'}</button>
          {editingCategoryId && <button className="ph-btn ph-btn-ghost" type="button" onClick={() => { setEditingCategoryId(''); setCategoryName(''); setCategoryWidth(''); setCategoryDepth('') }}>Cancel</button>}
        </form>
        {categories.length > 0 && <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={assignCategory}>
          <div><label htmlFor="rangeCategory" className="ph-label">Apply category</label><select id="rangeCategory" className="ph-input" required value={rangeCategoryId} onChange={event => setRangeCategoryId(event.target.value)}><option value="">Choose category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
          <div className="w-24"><label htmlFor="rangeFrom" className="ph-label">From booth #</label><input id="rangeFrom" className="ph-input" required type="number" min="1" max={booths.length} value={rangeFrom} onChange={event => setRangeFrom(event.target.value)} /></div>
          <div className="w-24"><label htmlFor="rangeTo" className="ph-label">To booth #</label><input id="rangeTo" className="ph-input" required type="number" min="1" max={booths.length} value={rangeTo} onChange={event => setRangeTo(event.target.value)} /></div>
          <button className="ph-btn ph-btn-secondary" disabled={categoryBusy || booths.length === 0 || !rangeCategoryId} type="submit">Apply to range</button>
        </form>}
        {categories.length > 0 && <p className="mt-1 text-xs text-[var(--text-muted)]">Applying a category replaces existing size overrides in that range.</p>}
        <div aria-live="polite" className="mt-2 text-sm">{categoryMessage && <p className="text-[var(--feedback-success)]">{categoryMessage}</p>}{categoryError && <p role="alert" className="text-[var(--ph-magenta-text)]">{categoryError}</p>}</div>
      </section>
      <section className="mx-auto max-w-[1200px] px-4 pt-5">
        <h2 className="text-xl font-bold">Booth setup</h2>
        <div className={`mt-4 grid gap-4 ${floorPlanUrl ? 'lg:grid-cols-[minmax(0,1fr)_280px]' : 'max-w-md'}`}>
          {floorPlanUrl && <BoothFloorPlan imageUrl={floorPlanUrl} booths={booths} selectedId={selectedForPlacement} onPlace={selectedForPlacement ? (x, y) => savePosition(x, y) : undefined} onBoothClick={item => { const booth = booths.find(candidate => candidate.id === item.id); if (booth) choosePlacement(booth) }} />}
          <form className="ph-card h-fit space-y-3 p-4" onSubmit={event => { event.preventDefault(); if (positionX !== '' && positionY !== '') savePosition(Number(positionX), Number(positionY)) }}>
            <label htmlFor="placementBooth" className="ph-label">Booth</label>
            <select id="placementBooth" className="ph-input" value={selectedForPlacement} onChange={event => { const booth = booths.find(item => item.id === event.target.value); if (booth) choosePlacement(booth) }}><option value="">Choose a booth</option>{booths.map(booth => <option key={booth.id} value={booth.id}>Booth #{booth.number}</option>)}</select>
            {floorPlanUrl && <>
            <div className="grid grid-cols-2 gap-2"><div><label htmlFor="positionX" className="ph-label">X (%)</label><input id="positionX" className="ph-input" type="number" min="0" max="100" step="0.1" value={positionX} onChange={event => { setLayoutMessage(''); setPositionX(event.target.value) }} /></div><div><label htmlFor="positionY" className="ph-label">Y (%)</label><input id="positionY" className="ph-input" type="number" min="0" max="100" step="0.1" value={positionY} onChange={event => { setLayoutMessage(''); setPositionY(event.target.value) }} /></div></div>
            <button className="ph-btn ph-btn-primary" type="submit" disabled={assigning || !selectedForPlacement || positionX === '' || positionY === ''}>{layoutAction === 'position' ? 'Saving position…' : 'Save position'}</button>
            {booths.find(booth => booth.id === selectedForPlacement)?.x !== undefined && <button className="ph-btn ph-btn-ghost" type="button" disabled={assigning} onClick={() => savePosition(null, null)}>Clear position</button>}
            </>}
            <div className="border-t pt-3 space-y-2">
              <label htmlFor="boothCategory" className="ph-label">Category</label><select id="boothCategory" className="ph-input" value={boothCategoryId} onChange={event => { setLayoutMessage(''); setBoothCategoryId(event.target.value); setBoothType(''); setBoothWidth(''); setBoothDepth('') }}><option value="">No category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
              {!boothCategoryId && <><label htmlFor="boothType" className="ph-label">Custom booth type</label><input id="boothType" className="ph-input" maxLength={50} value={boothType} onChange={event => { setLayoutMessage(''); setBoothType(event.target.value) }} placeholder="Optional label" /></>}
              {floorPlanUrl && <><label htmlFor="boothPrice" className="ph-label">Price per day (₱)</label><input id="boothPrice" className="ph-input" type="number" min="0" max="1000000" step="0.01" value={boothPrice} onChange={event => { setLayoutMessage(''); setBoothPrice(event.target.value) }} /></>}
              <div className="grid grid-cols-2 gap-2"><div><label htmlFor="boothWidth" className="ph-label">Width (m)</label><input id="boothWidth" className="ph-input" type="number" min="0.1" max="100" step="any" placeholder={String(categories.find(item => item.id === boothCategoryId)?.width ?? '')} value={boothWidth} onChange={event => { setLayoutMessage(''); setBoothWidth(event.target.value) }} /></div><div><label htmlFor="boothDepth" className="ph-label">Depth (m)</label><input id="boothDepth" className="ph-input" type="number" min="0.1" max="100" step="any" placeholder={String(categories.find(item => item.id === boothCategoryId)?.depth ?? '')} value={boothDepth} onChange={event => { setLayoutMessage(''); setBoothDepth(event.target.value) }} /></div></div>
              {boothCategoryId && <p className="text-xs text-[var(--text-muted)]">Leave both size fields blank to use the category size.</p>}
              <label htmlFor="boothDetails" className="ph-label">Details or amenities</label><textarea id="boothDetails" className="ph-input" rows={2} maxLength={200} value={boothDetails} onChange={event => { setLayoutMessage(''); setBoothDetails(event.target.value) }} placeholder="Electricity, table, chairs..." />
              <button className="ph-btn ph-btn-secondary" type="button" disabled={assigning || !selectedForPlacement || (Boolean(floorPlanUrl) && boothPrice === '')} onClick={saveDetails}>{layoutAction === 'details' ? 'Saving details…' : 'Save booth details'}</button>
            </div>
            <div aria-live="polite" className="text-sm">{layoutMessage && <p className="text-[var(--feedback-success)]">{layoutMessage}</p>}{layoutAction && <p>Saving booth {layoutAction}…</p>}</div>
            {layoutError && <p role="alert" className="text-sm text-[var(--ph-magenta-text)]">{layoutError}</p>}
          </form>
        </div>
      </section>
      <div style={{ padding: '20px 16px', maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }} className="md:flex-row">
        
        {/* LEFT PANEL: Vendors & Stats */}
        <div style={{ flex: '0 0 320px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
            {[
              { label: 'Total Booths', value: stats.total, color: 'var(--foreground)' },
              { label: 'Assigned', value: stats.assigned, color: 'var(--ph-magenta-text)' },
              { label: 'Available', value: stats.empty, color: 'var(--ph-green)' },
            ].map(s => (
              <div key={s.label} className="ph-card" style={{ padding: '12px', textAlign: 'center', background: 'var(--surface)' }}>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.4rem', color: s.color }}>{s.value}</div>
                <div style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.6 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Unassigned Vendors (Draggable) */}
          <div className="ph-card" style={{ background: 'var(--surface)', padding: '16px' }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.1rem', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <User size={18} /> Unassigned Vendors
            </h2>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              Drag an approved vendor and drop them onto an empty booth.
            </p>

            {approvedVendors.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Check size={24} style={{ opacity: 0.3, margin: '0 auto 8px' }} />
                <p style={{ fontSize: '0.85rem', fontWeight: 700, margin: 0 }}>All approved vendors assigned!</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '400px', overflowY: 'auto', paddingRight: '4px' }}>
                {approvedVendors.map(app => (
                  <div
                    key={app.userId}
                    draggable
                    onDragStart={e => handleDragStart(e, app.userId)}
                    onDragEnd={() => setDraggedVendor(null)}
                    style={{
                      padding: '10px 12px',
                      background: 'var(--surface-alt)',
                      border: '1.5px solid var(--border-color)',
                      borderRadius: '8px',
                      cursor: 'grab',
                      opacity: draggedVendor === app.userId ? 0.5 : 1,
                      transform: draggedVendor === app.userId ? 'scale(0.98)' : 'none',
                      transition: 'transform 0.1s',
                    }}
                  >
                    <p style={{ fontWeight: 800, fontSize: '0.9rem', margin: '0 0 2px' }}>{app.user.name}</p>
                    {app.user.vendorProfile?.productType && (
                      <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: 0 }}>{app.user.vendorProfile.productType}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Waitlist */}
          {waitlistedApps.length > 0 && (
            <div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1rem', marginBottom: '8px' }}>
                ⏳ Waitlist ({waitlistedApps.length})
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {waitlistedApps.map((app, i) => (
                  <div key={app.id} className="ph-card" style={{ background: 'var(--surface)', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '0.7rem', background: 'var(--ph-yellow)', color: 'var(--ph-ink)', border: '1.5px solid var(--ph-black)', borderRadius: '999px', padding: '2px 8px' }}>#{i + 1}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontWeight: 700, fontSize: '0.85rem', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{app.user.name}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT PANEL: Booth Grid */}
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, opacity: 0.6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Legend:</span>
            {[
              { color: 'var(--ph-green)', label: 'Empty' },
              { color: 'var(--ph-magenta)', label: 'Assigned' },
              { color: 'var(--ph-yellow)', label: 'Pending' },
            ].map(l => (
              <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: l.color, border: '1.5px solid var(--ph-black)' }} />
                <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>{l.label}</span>
              </div>
            ))}
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
              <Loader2 size={32} className="animate-spin mx-auto mb-4" />
              <p>Loading booths...</p>
            </div>
          ) : booths.length === 0 ? (
            <div className="ph-card" style={{ padding: '32px', textAlign: 'center', background: 'var(--surface)' }}>
              <Store size={40} strokeWidth={1.5} style={{ opacity: 0.3, margin: '0 auto 12px' }} />
              <p style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem' }}>No booths created yet</p>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))',
              gap: '12px',
            }}>
              {booths.map(booth => {
                const state = getBoothState(booth)
                const colors = boothColors[state]
                const isDragTarget = dragTarget === booth.id && !booth.vendorId

                return (
                  <div
                    key={booth.id}
                    onClick={() => setSelected(booth)}
                    onDragOver={(e) => !booth.vendorId && handleDragOver(e, booth.id)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => !booth.vendorId && handleDrop(e, booth.id)}
                    style={{
                      background: isDragTarget ? 'var(--ph-yellow)' : colors.bg,
                      border: `2.5px solid ${isDragTarget ? 'var(--ph-black)' : colors.border}`,
                      borderRadius: '12px',
                      boxShadow: isDragTarget ? 'none' : `3px 3px 0 ${colors.border}`,
                      padding: '12px 8px',
                      cursor: 'pointer',
                      transition: 'all 0.12s',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '4px',
                      minHeight: '80px',
                      justifyContent: 'center',
                      transform: isDragTarget ? 'scale(1.05)' : 'none',
                    }}
                  >
                    <span style={{ color: isDragTarget ? 'var(--ph-ink)' : colors.label, marginBottom: '2px' }}>
                      {booth.vendorId ? <Store size={20} strokeWidth={2.5} /> : <Store size={20} />}
                    </span>
                    <span style={{
                      fontFamily: 'var(--font-display)',
                      fontWeight: 800,
                      fontSize: '0.85rem',
                      color: isDragTarget ? 'var(--ph-ink)' : colors.label,
                    }}>
                      #{booth.number}
                    </span>
                    {booth.vendor && (
                      <span style={{
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        color: colors.label,
                        opacity: 0.9,
                        maxWidth: '68px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        textAlign: 'center',
                      }}>
                        {booth.vendor.name.split(' ')[0]}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── BOOTH DETAIL MODAL ── */}
      {selected && (
        <>
          <div
            onClick={() => { setSelected(null) }}
            style={{
              position: 'fixed', inset: 0,
              background: 'rgba(0,0,0,0.5)',
              zIndex: 40,
              animation: 'ph-fade-in 0.2s ease',
            }}
          />
          <div style={{
            position: 'fixed',
            bottom: 0, left: 0, right: 0,
            background: 'var(--surface)',
            borderRadius: '20px 20px 0 0',
            border: '2.5px solid var(--ph-black)',
            borderBottom: 'none',
            maxHeight: '75dvh',
            overflowY: 'auto',
            zIndex: 50,
            animation: 'ph-slide-up 0.28s cubic-bezier(0.34,1.56,0.64,1)',
          }}>
            {/* Drag handle */}
            <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 4px' }}>
              <div style={{ width: '36px', height: '4px', background: 'var(--border-color)', borderRadius: '999px' }} />
            </div>

            <div style={{ padding: '16px 20px 32px', maxWidth: '600px', margin: '0 auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
                <div>
                  <p style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', opacity: 0.5, margin: '0 0 4px' }}>
                    {selected.vendorId ? 'Assigned Booth' : 'Empty Booth'}
                  </p>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.6rem', margin: 0 }}>
                    Booth #{selected.number}
                  </h2>
                </div>
                <div style={{
                  width: '52px', height: '52px',
                  background: selected.vendorId ? 'var(--ph-magenta)' : 'var(--ph-green)',
                  border: '2.5px solid var(--ph-black)',
                  borderRadius: '12px',
                  boxShadow: '3px 3px 0 var(--ph-black)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: selected.vendorId ? 'var(--on-magenta)' : 'var(--ph-ink)'
                }}>
                  <Store size={24} strokeWidth={selected.vendorId ? 2.5 : 2} />
                </div>
              </div>

              {selected.vendorId ? (
                /* Already assigned */
                <div style={{
                  background: 'var(--ph-lavender)',
                  border: '2px solid var(--ph-black)',
                  borderRadius: '12px',
                  padding: '16px',
                  color: 'var(--ph-ink)',
                }}>
                  <p style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', opacity: 0.7, margin: '0 0 6px' }}>Assigned To</p>
                  <p style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <User size={16} /> {selected.vendor?.name}
                  </p>
                  <button className="ph-btn ph-btn-ghost" disabled={assigning} onClick={() => unassign(selected.id)} style={{ marginTop: '12px' }}>Unassign booth</button>
                  <button className="ph-btn ph-btn-secondary" disabled={assigning} onClick={() => checkIn(selected.id, !selected.checkedInAt)} style={{ marginTop: '12px', marginLeft: '8px' }}>{selected.checkedInAt ? 'Undo check-in' : 'Check in vendor'}</button>
                </div>
              ) : (
                /* Assign vendor (fallback if drag/drop isn't used) */
                <div>
                  <p style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: '12px' }}>
                    Assign an approved vendor to this booth:
                  </p>

                  {approvedVendors.length === 0 ? (
                    <div style={{
                      background: 'var(--surface-alt)',
                      border: '2px dashed var(--border-color)',
                      borderRadius: '12px',
                      padding: '24px',
                      textAlign: 'center',
                    }}>
                      <Store size={32} style={{ opacity: 0.2, margin: '0 auto 8px' }} />
                      <p style={{ fontWeight: 700, margin: 0 }}>No approved vendors available</p>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {approvedVendors.map(app => (
                        <button
                          key={app.id}
                          disabled={assigning}
                          onClick={() => assign(selected.id, app.userId)}
                          style={{
                            background: 'var(--surface)',
                            border: '2.5px solid var(--ph-black)',
                            borderRadius: '12px',
                            boxShadow: '3px 3px 0 var(--ph-black)',
                            padding: '14px 16px',
                            textAlign: 'left',
                            cursor: assigning ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            opacity: assigning ? 0.6 : 1,
                            color: 'var(--foreground)'
                          }}
                        >
                          <div>
                            <p style={{ fontWeight: 800, fontFamily: 'var(--font-display)', fontSize: '0.95rem', margin: 0 }}>
                              {app.user.name}
                            </p>
                            {app.user.vendorProfile?.productType && (
                              <p style={{ fontSize: '0.75rem', opacity: 0.6, margin: '2px 0 0' }}>
                                {app.user.vendorProfile.productType}
                              </p>
                            )}
                          </div>
                          <span style={{
                            background: 'var(--ph-green)',
                            color: 'var(--ph-ink)',
                            border: '2px solid var(--ph-black)',
                            borderRadius: '999px',
                            padding: '4px 12px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}>
                            {assigning ? <Loader2 size={12} className="animate-spin" /> : <><Check size={12} /> Assign</>}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <style>{`
        @keyframes ph-slide-up {
          from { transform: translateY(100%); }
          to   { transform: translateY(0); }
        }
        @keyframes ph-fade-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @media (min-width: 768px) {
          .md\\:flex-row { flex-direction: row !important; }
        }
      `}</style>
    </div>
  )
}

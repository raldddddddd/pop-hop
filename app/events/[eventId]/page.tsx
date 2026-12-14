import Link from 'next/link'
import { notFound } from 'next/navigation'
import EventApplicationForm from '@/components/EventApplicationForm'
import { eventDays, isEventCurrent, isTodayOrLaterInManila } from '@/lib/event-time'
import { readStore } from '@/lib/local-store'

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params
  const store = await readStore()
  const event = store.events.find(item => item.id === eventId && item.status === 'PUBLISHED' && isEventCurrent(item))
  if (!event) notFound()
  const organizer = store.users.find(item => item.id === event.organizerId)
  const organizerProfile = store.organizerProfiles.find(item => item.userId === event.organizerId)
  const availability = eventDays(event).map(date => event.boothLimit - store.applications.filter(item => item.eventId === event.id && item.status === 'APPROVED' && (item.dates || eventDays(event)).includes(date)).length)
  const available = Math.max(0, ...availability)
  const boothPrices = event.floorPlanUrl ? store.booths.filter(booth => booth.eventId === event.id && booth.x !== undefined && booth.y !== undefined).map(booth => booth.price ?? event.price) : []
  const minPrice = boothPrices.length ? Math.min(...boothPrices) : event.price
  const maxPrice = boothPrices.length ? Math.max(...boothPrices) : event.price
  const boothCategories = (event.boothCategories || []).map(category => ({ ...category, count: store.booths.filter(booth => booth.eventId === event.id && booth.categoryId === category.id).length })).filter(category => category.count > 0)
  const details = [
    ['Date', new Date(event.date).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })],
    ['Public hours', event.startTime ? `${event.startTime}${event.endTime ? `–${event.endTime}` : ''}` : 'Ask organizer'],
    ['Duration', `${event.durationDays} day${event.durationDays === 1 ? '' : 's'}`],
    ['Venue', event.address], [event.floorPlanUrl ? 'Booth fee per day' : 'Booth fee', minPrice === maxPrice ? `₱${minPrice.toLocaleString()}` : `₱${minPrice.toLocaleString()}–₱${maxPrice.toLocaleString()}`],
    ['Booths', event.durationDays > 1 ? `Up to ${available} available on a day of ${event.boothLimit}` : `${available} available of ${event.boothLimit}`],
    ['Included with booth', event.inclusions], ['Application deadline', event.applicationDeadline],
    ['Expected decision', event.decisionDate], ['Payment deadline', event.paymentDeadline],
    ['Vendor setup', event.setupTime], ['Pack-down', event.packDownTime],
  ].filter(([, value]) => Boolean(value))
  return <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
    <Link href="/events" className="text-sm underline">← All events</Link>
    {event.imageUrl && <img src={event.imageUrl} alt="" className="mt-4 max-h-80 w-full rounded-xl object-cover" />}
    <h1 className="mt-5 text-3xl font-bold">{event.title}</h1>
    <p className="mt-2 text-sm">Organized by <Link href={`/organizers/${event.organizerId}`} className="font-semibold underline">{organizerProfile?.organizationName || organizer?.name || 'Organizer'}</Link></p>
    {event.description && <p className="mt-5 whitespace-pre-wrap">{event.description}</p>}
    <div className="mt-7 grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-7">
        <section><h2 className="mb-3 text-xl font-bold">Event details</h2><dl className="grid gap-3 sm:grid-cols-2">{details.map(([label, value]) => <div key={label} className="border-b pb-2"><dt className="text-xs font-semibold uppercase text-[var(--text-muted)]">{label}</dt><dd className="mt-1 text-sm">{value}</dd></div>)}</dl>{event.address && <a href={`https://maps.google.com/?q=${encodeURIComponent(event.address)}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm underline">Open venue in Google Maps</a>}</section>
        {boothCategories.length > 0 && <section><h2 className="mb-2 text-xl font-bold">Booth categories</h2><ul className="space-y-1 text-sm">{boothCategories.map(category => <li key={category.id}>{category.name}: {category.width} × {category.depth} m base size · {category.count} booth{category.count === 1 ? '' : 's'}</li>)}</ul></section>}
        {(event.eligibleCategories?.length || event.allowedProducts || event.restrictedProducts) && <section><h2 className="mb-2 text-xl font-bold">Products and eligibility</h2>{!!event.eligibleCategories?.length && <p>Categories: {event.eligibleCategories.join(', ')}</p>}{event.allowedProducts && <p className="mt-2 whitespace-pre-wrap">Allowed: {event.allowedProducts}</p>}{event.restrictedProducts && <p className="mt-2 whitespace-pre-wrap">Restricted: {event.restrictedProducts}</p>}</section>}
        {event.venueInstructions && <section><h2 className="mb-2 text-xl font-bold">Arrival and venue instructions</h2><p className="whitespace-pre-wrap">{event.venueInstructions}</p></section>}
        {event.cancellationPolicy && <section><h2 className="mb-2 text-xl font-bold">Cancellation and refunds</h2><p className="whitespace-pre-wrap">{event.cancellationPolicy}</p></section>}
        {event.requiredDocumentLabel && <p className="text-sm">Application document required: {event.requiredDocumentLabel}</p>}
      </div>
      <div><EventApplicationForm event={{ ...event, paymentDetails: '' }} applicationsOpen={!event.applicationDeadline || isTodayOrLaterInManila(event.applicationDeadline)} availableBooths={available} /></div>
    </div>
  </div>
}

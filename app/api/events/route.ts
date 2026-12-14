import { readStore } from '@/lib/local-store'
import { eventDays, isEventCurrent, isTodayOrLaterInManila } from '@/lib/event-time'

export async function GET() {
  const store = await readStore()
  return Response.json(store.events.filter(e => e.status === 'PUBLISHED' && isEventCurrent(e)).sort((a, b) => a.date.localeCompare(b.date)).map(event => {
    const availability = eventDays(event).map(date => event.boothLimit - store.applications.filter(application => application.eventId === event.id && application.status === 'APPROVED' && (application.dates || eventDays(event)).includes(date)).length)
    const prices = event.floorPlanUrl ? store.booths.filter(booth => booth.eventId === event.id && booth.x !== undefined && booth.y !== undefined).map(booth => booth.price ?? event.price) : []
    return { ...event, paymentDetails: undefined, minPrice: prices.length ? Math.min(...prices) : event.price, maxPrice: prices.length ? Math.max(...prices) : event.price, availableBooths: Math.max(0, ...availability), applicationsOpen: !event.applicationDeadline || isTodayOrLaterInManila(event.applicationDeadline) }
  }))
}

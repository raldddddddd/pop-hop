import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { changeStore, notify, refundableAmount } from '@/lib/local-store'
import { eventDays } from '@/lib/event-time'

export async function POST(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const { boothId, vendorId, date: requestedDate } = await req.json()
    const result = await changeStore(store => {
      const booth = store.booths.find(b => b.id === boothId)
      if (!booth) throw new ApiError('Booth not found', 404)
      const event = requireEvent(store, booth.eventId, user)
      const date = requestedDate || eventDays(event)[0]
      if (!eventDays(event).includes(date)) throw new ApiError('Invalid event day')
      if (event.status === 'CANCELLED') throw new ApiError('Event is cancelled')
      if (store.bookings.some(b => b.boothId === boothId && b.date === date)) throw new ApiError('Booth is already assigned')
      const application = store.applications.find(a => a.eventId === booth.eventId && a.userId === vendorId && a.status === 'APPROVED')
      if (!application) throw new ApiError('Vendor is not approved for this event')
      if (!(application.dates || eventDays(event)).includes(date)) throw new ApiError('Vendor did not apply for this day')
      if (application.paymentStatus === 'PENDING') throw new ApiError('Wait for payment review before changing the booking')
      if (store.bookings.some(b => b.eventId === booth.eventId && b.date === date && b.userId === vendorId)) throw new ApiError('Vendor already has a booth for this day')
      store.bookings.push({ boothId, eventId: event.id, userId: vendorId, date })
      application.boothId = booth.id
      if (application.refundStatus === 'PENDING' && refundableAmount(store, application) === 0) application.refundStatus = application.refundAmount ? 'REFUNDED' : undefined
      notify(store, vendorId, 'Booth assigned', `${event.title}: Booth #${booth.number} on ${date}.`, '/dashboard/vendor')
      return { success: true }
    })
    return Response.json(result)
  } catch (error) { return responseError(error) }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const { boothId, date: requestedDate } = await req.json()
    const result = await changeStore(store => {
      const booth = store.booths.find(b => b.id === boothId)
      if (!booth) throw new ApiError('Booth not found', 404)
      const event = requireEvent(store, booth.eventId, user)
      const date = requestedDate || eventDays(event)[0]
      if (!eventDays(event).includes(date)) throw new ApiError('Invalid event day')
      const booking = store.bookings.find(b => b.boothId === booth.id && b.date === date)
      if (!booking) throw new ApiError('Booth is already empty')
      store.bookings = store.bookings.filter(b => b !== booking)
      const application = store.applications.find(a => a.eventId === event.id && a.userId === booking.userId)
      if (application && !store.bookings.some(b => b.eventId === event.id && b.userId === booking.userId)) application.boothId = null
      if (application && refundableAmount(store, application) > 0) application.refundStatus = 'PENDING'
      notify(store, booking.userId, 'Booth assignment changed', `${event.title}: Booth #${booth.number} on ${date} was unassigned.`, '/dashboard/vendor')
      return { success: true }
    })
    return Response.json(result)
  } catch (error) { return responseError(error) }
}

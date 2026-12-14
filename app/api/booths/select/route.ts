import { ApiError, requireUser, responseError } from '@/lib/api'
import { eventDays, isTodayOrLaterInManila } from '@/lib/event-time'
import { changeStore, notify, refundableAmount } from '@/lib/local-store'

export async function POST(req: Request) {
  try {
    const user = await requireUser('VENDOR')
    const { boothId, date } = await req.json()
    if (typeof boothId !== 'string' || typeof date !== 'string') throw new ApiError('Booth and date are required')
    const booking = await changeStore(store => {
      const booth = store.booths.find(item => item.id === boothId)
      if (!booth) throw new ApiError('Booth not found', 404)
      const event = store.events.find(item => item.id === booth.eventId)
      if (!event || event.status === 'CANCELLED' || !event.floorPlanUrl || booth.x === undefined || booth.y === undefined || !eventDays(event).includes(date) || !isTodayOrLaterInManila(date)) throw new ApiError('Booth is unavailable')
      const application = store.applications.find(item => item.eventId === event.id && item.userId === user.userId)
      if (!application || application.status !== 'APPROVED' || !(application.dates || eventDays(event)).includes(date)) throw new ApiError('You are not approved for this day', 403)
      if ((application.paymentDueDate || event.paymentDeadline) && !isTodayOrLaterInManila(application.paymentDueDate || event.paymentDeadline!)) throw new ApiError('Payment deadline has passed')
      if (application.paymentStatus === 'PENDING') throw new ApiError('Wait for payment review before changing the booking')
      if (store.bookings.some(item => item.boothId === booth.id && item.date === date)) throw new ApiError('Booth is already taken', 409)
      if (store.bookings.some(item => item.eventId === event.id && item.date === date && item.userId === user.userId)) throw new ApiError('You already have a booth for this day', 409)
      const booking = { boothId: booth.id, eventId: event.id, userId: user.userId, date }
      store.bookings.push(booking)
      application.boothId = booth.id
      if (application.refundStatus === 'PENDING' && refundableAmount(store, application) === 0) application.refundStatus = application.refundAmount ? 'REFUNDED' : undefined
      for (const organizerId of [event.organizerId, ...event.collaboratorIds]) notify(store, organizerId, 'Vendor chose a booth', `${store.users.find(item => item.id === user.userId)?.name || 'A vendor'} chose booth #${booth.number} for ${date}.`, `/dashboard/organizer/booths/${event.id}`)
      return booking
    })
    return Response.json(booking)
  } catch (error) { return responseError(error) }
}

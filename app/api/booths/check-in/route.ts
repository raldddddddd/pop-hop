import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { balanceDue, changeStore, notify, now } from '@/lib/local-store'
import { eventDays } from '@/lib/event-time'

export async function PATCH(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const { boothId, date, checkedIn } = await req.json()
    if (typeof boothId !== 'string' || typeof date !== 'string' || typeof checkedIn !== 'boolean') throw new ApiError('Invalid check-in')
    const result = await changeStore(store => {
      const booth = store.booths.find(b => b.id === boothId)
      if (!booth) throw new ApiError('Booth not found', 404)
      const event = requireEvent(store, booth.eventId, user)
      if (!eventDays(event).includes(date)) throw new ApiError('Invalid event day')
      const booking = store.bookings.find(b => b.boothId === boothId && b.date === date)
      if (!booking) throw new ApiError('No vendor assigned', 404)
      const application = store.applications.find(a => a.eventId === event.id && a.userId === booking.userId)
      if (checkedIn && (!application || application.status !== 'APPROVED' || balanceDue(store, application) > 0 || application.paymentStatus === 'PENDING')) throw new ApiError('Payment must be verified before check-in')
      booking.checkedInAt = checkedIn ? now() : undefined
      if (checkedIn) notify(store, booking.userId, 'Checked in', `${event.title}: Check-in recorded for ${date}.`, '/dashboard/vendor')
      return { checkedInAt: booking.checkedInAt || null }
    })
    return Response.json(result)
  } catch (error) { return responseError(error) }
}

import { changeStore, balanceDue, notify, promoteWaitlist } from '@/lib/local-store'
import { eventDays } from '@/lib/event-time'

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 })
  const today = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const result = await changeStore(store => {
    let reminded = 0
    let expired = 0
    for (const application of store.applications) {
      const event = store.events.find(item => item.id === application.eventId)
      if (!event || !(application.paymentDueDate || event.paymentDeadline) || event.status === 'CANCELLED' || application.status !== 'APPROVED' || application.paymentStatus === 'PENDING') continue
      const dueDate = application.paymentDueDate || event.paymentDeadline!
      const paidBooths = store.booths.some(booth => booth.eventId === event.id && (booth.price || 0) > 0)
      if (event.price <= 0 && !paidBooths) continue
      const missingBooth = Boolean(event.floorPlanUrl && (application.dates || eventDays(event)).some(date => !store.bookings.some(booking => booking.eventId === event.id && booking.userId === application.userId && booking.date === date)))
      if (!missingBooth && balanceDue(store, application) <= 0) continue
      const daysLeft = Math.round((Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000)
      if (daysLeft < 0) {
        application.status = 'REJECTED'
        application.decisionNote = 'Payment deadline passed.'
        application.requestedDates = undefined
        store.bookings = store.bookings.filter(booking => booking.eventId !== event.id || booking.userId !== application.userId)
        application.boothId = null
        if ((application.paymentAmount || 0) > 0) application.refundStatus = 'PENDING'
        notify(store, application.userId, 'Payment deadline passed', `${event.title}: Your reserved capacity was released. Contact the organizer about any payment already made.`, '/dashboard/vendor')
        for (const organizerId of [event.organizerId, ...event.collaboratorIds]) notify(store, organizerId, 'Unpaid booking released', `${event.title}: A booking passed its payment deadline.`, `/dashboard/organizer/applications/${event.id}`)
        promoteWaitlist(store, event.id)
        expired++
      } else if ((daysLeft === 2 || daysLeft === 0) && application.paymentReminderDay !== today) {
        notify(store, application.userId, 'Payment deadline reminder', `${event.title}: ${missingBooth ? 'Choose a booth for each day and ' : ''}submit payment proof by ${dueDate}.`, '/dashboard/vendor')
        application.paymentReminderDay = today
        reminded++
      }
    }
    return { reminded, expired }
  })
  return Response.json(result)
}

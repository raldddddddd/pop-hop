import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { changeStore, notify, now, promoteWaitlist, refundableAmount } from '@/lib/local-store'
import { eventDays, isEventCurrent, isTodayOrLaterInManila, shortPaymentWindow } from '@/lib/event-time'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser('VENDOR')
    const { dates } = await req.json()
    const { id } = await params
    const result = await changeStore(store => {
      const application = store.applications.find(item => item.id === id)
      if (!application) throw new ApiError('Application not found', 404)
      if (application.userId !== user.userId) throw new ApiError('Forbidden', 403)
      const event = store.events.find(item => item.id === application.eventId)
      if (!event || event.status === 'CANCELLED' || !isEventCurrent(event) || application.paymentStatus === 'PENDING' || !['PENDING', 'WAITLISTED', 'APPROVED'].includes(application.status)) throw new ApiError('Dates cannot be changed for this application')
      const current = application.dates || eventDays(event)
      if (!Array.isArray(dates) || dates.length < 1 || dates.length > eventDays(event).length || dates.some(date => typeof date !== 'string' || !eventDays(event).includes(date)) || new Set(dates).size !== dates.length) throw new ApiError('Choose valid event days')
      if (dates.some(date => !current.includes(date) && !isTodayOrLaterInManila(date)) || current.some(date => !dates.includes(date) && !isTodayOrLaterInManila(date))) throw new ApiError('Past event days cannot change')
      if (store.bookings.some(booking => booking.eventId === event.id && booking.userId === user.userId && !dates.includes(booking.date) && booking.checkedInAt)) throw new ApiError('Checked-in days cannot change')
      if (dates.length === current.length && dates.every(date => current.includes(date))) throw new ApiError('Choose different days')
      if (application.requestedDates) throw new ApiError('A date change request is already pending')
      application.requestedDates = [...dates].sort()
      application.dateChangeRequestedAt = now()
      for (const organizerId of [event.organizerId, ...event.collaboratorIds]) notify(store, organizerId, 'Date change requested', `${store.users.find(item => item.id === user.userId)?.name || 'A vendor'} requested different days for ${event.title}.`, `/dashboard/organizer/applications/${event.id}`)
      return { requestedDates: application.requestedDates }
    })
    return Response.json(result)
  } catch (error) { return responseError(error) }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser('ORGANIZER')
    const { approved } = await req.json()
    if (typeof approved !== 'boolean') throw new ApiError('Decision is required')
    const { id } = await params
    const result = await changeStore(store => {
      const application = store.applications.find(item => item.id === id)
      if (!application) throw new ApiError('Application not found', 404)
      const event = requireEvent(store, application.eventId, user)
      if (!application.requestedDates || event.status === 'CANCELLED' || !isEventCurrent(event) || application.paymentStatus === 'PENDING') throw new ApiError('No active date change request or payment is under review')
      const current = application.dates || eventDays(event)
      const next = application.requestedDates
      if (approved) {
        if (next.some(date => !current.includes(date) && !isTodayOrLaterInManila(date)) || current.some(date => !next.includes(date) && !isTodayOrLaterInManila(date))) throw new ApiError('Past event days cannot change')
        if (store.bookings.some(booking => booking.eventId === event.id && booking.userId === application.userId && !next.includes(booking.date) && booking.checkedInAt)) throw new ApiError('Checked-in days cannot change')
        if (application.status === 'APPROVED' && next.some(date => !current.includes(date) && store.applications.filter(other => other.id !== application.id && other.eventId === event.id && other.status === 'APPROVED' && (other.dates || eventDays(event)).includes(date)).length >= event.boothLimit)) throw new ApiError('No capacity on a requested day')
        if ((application.paymentDueDate || event.paymentDeadline) && !isTodayOrLaterInManila(application.paymentDueDate || event.paymentDeadline!) && next.some(date => !current.includes(date))) { application.paymentDueDate = shortPaymentWindow(event); application.paymentReminderDay = undefined }
        store.bookings = store.bookings.filter(booking => booking.eventId !== event.id || booking.userId !== application.userId || next.includes(booking.date))
        application.dates = next
        application.boothId = store.bookings.find(booking => booking.eventId === event.id && booking.userId === application.userId)?.boothId || null
        if (application.status === 'APPROVED') promoteWaitlist(store, event.id)
        if (refundableAmount(store, application) > 0) application.refundStatus = 'PENDING'
      }
      application.requestedDates = undefined
      application.dateChangeRequestedAt = undefined
      notify(store, application.userId, approved ? 'Date change approved' : 'Date change declined', `${event.title}: ${approved ? 'Your requested days were approved. Choose a booth for any new day.' : 'Your booked days are unchanged.'}`, '/dashboard/vendor')
      return { dates: application.dates || current, approved }
    })
    return Response.json(result)
  } catch (error) { return responseError(error) }
}

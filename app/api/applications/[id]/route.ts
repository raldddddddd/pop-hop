import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { changeStore, notify, promoteWaitlist } from '@/lib/local-store'
import { eventDays, isEventCurrent, isTodayOrLaterInManila, shortPaymentWindow } from '@/lib/event-time'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser('ORGANIZER')
    const { status, decisionNote } = await req.json()
    if (status !== 'APPROVED' && status !== 'REJECTED' && status !== 'WAITLISTED') throw new ApiError('Invalid status')
    if (decisionNote !== undefined && (typeof decisionNote !== 'string' || decisionNote.length > 500)) throw new ApiError('Decision note must be under 500 characters')
    const { id } = await params
    const application = await changeStore(store => {
      const application = store.applications.find(a => a.id === id)
      if (!application) throw new ApiError('Application not found', 404)
      const event = requireEvent(store, application.eventId, user)
      if (event.status === 'CANCELLED') throw new ApiError('Event is cancelled')
      if (status === 'WAITLISTED' ? application.status !== 'WAITLISTED' : application.status !== 'PENDING') throw new ApiError('Only pending applications can be reviewed')
      if (status === 'APPROVED' && event.paymentDeadline && !isTodayOrLaterInManila(event.paymentDeadline) && !eventDays(event).some(day => isTodayOrLaterInManila(day))) throw new ApiError('Event has ended')
      if (status === 'APPROVED' && (application.dates || eventDays(event)).some(date => store.applications.filter(a => a.eventId === event.id && a.status === 'APPROVED' && (a.dates || eventDays(event)).includes(date)).length >= event.boothLimit)) throw new ApiError('No booths remain on one of the selected days')
      application.status = status
      application.decisionNote = (decisionNote || '').trim()
      if (status === 'APPROVED') {
        if (event.paymentDeadline) {
          const today = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
          application.paymentDueDate = event.paymentDeadline >= today ? event.paymentDeadline : shortPaymentWindow(event)
        }
        for (const other of store.applications) if (other.eventId === event.id && other.status === 'PENDING' && (other.dates || eventDays(event)).some(date => store.applications.filter(a => a.eventId === event.id && a.status === 'APPROVED' && (a.dates || eventDays(event)).includes(date)).length >= event.boothLimit)) {
          other.status = 'WAITLISTED'
          notify(store, other.userId, 'Application waitlisted', `${event.title}: Available booths are filled for one of your selected days.`, '/dashboard/vendor')
        }
      }
      if (status === 'REJECTED') promoteWaitlist(store, event.id)
      notify(store, application.userId, `Application ${status.toLowerCase()}`, `${event.title}: ${application.decisionNote || `Your application is ${status.toLowerCase()}.`}`, '/dashboard/vendor')
      return application
    })
    return Response.json(application)
  } catch (error) { return responseError(error) }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser('VENDOR')
    const { id } = await params
    const application = await changeStore(store => {
      const application = store.applications.find(a => a.id === id)
      if (!application) throw new ApiError('Application not found', 404)
      if (application.userId !== user.userId) throw new ApiError('Forbidden', 403)
      if (application.status === 'WITHDRAWN' || application.status === 'REJECTED') throw new ApiError('Application is already closed')
      const event = store.events.find(e => e.id === application.eventId)
      if (!event || event.status === 'CANCELLED' || !isEventCurrent(event)) throw new ApiError('This event is no longer open for withdrawals')
      const wasApproved = application.status === 'APPROVED'
      application.status = 'WITHDRAWN'
      store.bookings = store.bookings.filter(b => b.eventId !== application.eventId || b.userId !== application.userId)
      application.boothId = null
      if ((application.paymentAmount || 0) > (application.refundAmount || 0)) application.refundStatus = 'PENDING'
      notify(store, event.organizerId, 'Vendor withdrew', `${store.users.find(u => u.id === application.userId)?.name || 'A vendor'} withdrew from ${event.title}.${application.refundStatus ? ' Review the payment refund.' : ''}`, `/dashboard/organizer/applications/${event.id}`)
      if (wasApproved) promoteWaitlist(store, application.eventId)
      return application
    })
    return Response.json(application)
  } catch (error) { return responseError(error) }
}

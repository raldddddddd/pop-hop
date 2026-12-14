import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { changeStore, id, now, notify } from '@/lib/local-store'
import { isTodayOrLaterInManila } from '@/lib/event-time'
import { eventInput } from '@/services/event.service'

export async function PATCH(req: Request, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser('ORGANIZER')
    const { status } = await req.json()
    if (!['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED'].includes(status)) throw new ApiError('Invalid status')
    const { eventId } = await params
    const event = await changeStore(store => {
      const event = requireEvent(store, eventId, user)
      if (event.status === 'CANCELLED') throw new ApiError('Cancelled events cannot be reopened')
      if (status === 'PUBLISHED') {
        eventInput({ ...event, date: event.date.slice(0, 10) })
        if (!isTodayOrLaterInManila(event.date)) throw new ApiError('Past events cannot be published')
      }
      if (event.status !== status) {
        event.status = status
        if (status === 'CANCELLED') {
          store.announcements.push({ id: id(), eventId, title: 'Event cancelled', content: `${event.title} has been cancelled. Contact the organizer about any payment already made.`, createdAt: now() })
          for (const application of store.applications) if (application.eventId === eventId && application.status !== 'WITHDRAWN' && application.status !== 'REJECTED') {
            if ((application.paymentAmount || 0) > (application.refundAmount || 0)) application.refundStatus = 'PENDING'
            notify(store, application.userId, 'Event cancelled', `${event.title} was cancelled.${application.refundStatus ? ' Contact the organizer about your refund.' : ''}`, '/dashboard/vendor')
          }
        }
      }
      return event
    })
    return Response.json(event)
  } catch (error) { return responseError(error) }
}

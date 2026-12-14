import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { changeStore } from '@/lib/local-store'
import { eventEndTime } from '@/lib/event-time'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser('ORGANIZER')
    const { rating, feedback } = await req.json()
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || typeof feedback !== 'string' || feedback.length > 1000) throw new ApiError('Invalid rating or feedback')
    const { id } = await params
    const application = await changeStore(store => {
      const application = store.applications.find(a => a.id === id)
      if (!application) throw new ApiError('Application not found', 404)
      const event = requireEvent(store, application.eventId, user)
      if (event.status === 'CANCELLED') throw new ApiError('Cancelled events cannot be rated')
      if (application.status !== 'APPROVED' || eventEndTime(event.date, event.durationDays) > Date.now()) throw new ApiError('Rate vendors after the event')
      if (application.organizerRating) throw new ApiError('Already rated')
      application.organizerRating = rating
      application.organizerFeedback = feedback.trim()
      return application
    })
    return Response.json(application)
  } catch (error) { return responseError(error) }
}

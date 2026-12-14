import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { changeStore, manages, readStore } from '@/lib/local-store'
import { eventInput } from '@/services/event.service'
import { isTodayOrLaterInManila } from '@/lib/event-time'

export async function GET(_req: Request, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser()
    const { eventId } = await params
    const store = await readStore()
    const event = store.events.find(item => item.id === eventId)
    if (!event) throw new ApiError('Event not found', 404)
    if (!manages(event, user) && !store.applications.some(application => application.eventId === eventId && application.userId === user.userId && application.status === 'APPROVED')) throw new ApiError('Forbidden', 403)
    return Response.json(event)
  } catch (error) { return responseError(error) }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser('ORGANIZER')
    const { eventId } = await params
    const body = await req.json()
    const event = await changeStore(store => {
      const event = requireEvent(store, eventId, user)
      if (event.status === 'CANCELLED') throw new ApiError('Cancelled events cannot be edited')
      const input = eventInput({ ...body, boothLimit: event.boothLimit })
      if (store.applications.some(application => application.eventId === event.id) && (input.date !== event.date || input.durationDays !== event.durationDays)) throw new ApiError('Event dates cannot change after applications open')
      if (event.status === 'PUBLISHED' && !isTodayOrLaterInManila(input.date)) throw new ApiError('Published events need an upcoming date')
      Object.assign(event, input)
      return event
    })
    return Response.json(event)
  } catch (error) { return responseError(error) }
}

import { ApiError, requireUser, responseError } from '@/lib/api'
import { boothView, manages, readStore } from '@/lib/local-store'
import { eventDays } from '@/lib/event-time'

export async function GET(req: Request, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser()
    const { eventId } = await params
    const store = await readStore()
    const event = store.events.find(e => e.id === eventId)
    if (!event) throw new ApiError('Event not found', 404)
    const date = new URL(req.url).searchParams.get('date') || eventDays(event)[0]
    if (!eventDays(event).includes(date)) throw new ApiError('Invalid event day')
    const approved = store.applications.some(a => a.eventId === eventId && a.userId === user.userId && a.status === 'APPROVED')
    if (!manages(event, user) && !approved) throw new ApiError('Forbidden', 403)
    return Response.json(store.booths.filter(b => b.eventId === eventId).map(b => boothView(store, b, date)))
  } catch (error) { return responseError(error) }
}

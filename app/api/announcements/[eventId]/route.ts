import { ApiError, eventParticipant, requireUser, responseError } from '@/lib/api'
import { readStore } from '@/lib/local-store'

export async function GET(_req: Request, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser()
    const { eventId } = await params
    const store = await readStore()
    const event = store.events.find(e => e.id === eventId)
    if (!event) throw new ApiError('Event not found', 404)
    if (!eventParticipant(store, event, user.userId)) throw new ApiError('Forbidden', 403)
    return Response.json(store.announcements.filter(a => a.eventId === eventId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  } catch (error) { return responseError(error) }
}

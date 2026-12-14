import { ApiError, requireUser, responseError, validText } from '@/lib/api'
import { changeStore, publicUser } from '@/lib/local-store'

export async function POST(req: Request, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser('ORGANIZER')
    const email = validText((await req.json()).email, 'Email', 254).toLowerCase()
    const { eventId } = await params
    const collaborator = await changeStore(store => {
      const event = store.events.find(e => e.id === eventId)
      if (!event) throw new ApiError('Event not found', 404)
      if (event.organizerId !== user.userId) throw new ApiError('Only the event owner can add collaborators', 403)
      const collaborator = store.users.find(u => u.email === email && u.role === 'ORGANIZER')
      if (!collaborator) throw new ApiError('Registered organizer not found', 404)
      if (collaborator.id !== user.userId && !event.collaboratorIds.includes(collaborator.id)) event.collaboratorIds.push(collaborator.id)
      return collaborator
    })
    return Response.json({ data: publicUser(collaborator) })
  } catch (error) { return responseError(error) }
}

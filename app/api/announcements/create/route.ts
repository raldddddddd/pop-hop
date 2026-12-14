import { requireEvent, requireUser, responseError, validText } from '@/lib/api'
import { changeStore, id, now, notify } from '@/lib/local-store'

export async function POST(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const body = await req.json()
    const title = validText(body.title, 'Title', 150)
    const content = validText(body.content, 'Message', 3000)
    const announcement = await changeStore(store => {
      requireEvent(store, body.eventId, user)
      const announcement = { id: id(), eventId: body.eventId as string, title, content, createdAt: now() }
      store.announcements.push(announcement)
      for (const application of store.applications) if (application.eventId === body.eventId && ['PENDING', 'APPROVED', 'WAITLISTED'].includes(application.status)) notify(store, application.userId, title, content, '/dashboard/vendor')
      return announcement
    })
    return Response.json(announcement)
  } catch (error) { return responseError(error) }
}

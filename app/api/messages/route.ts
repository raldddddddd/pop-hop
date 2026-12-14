import { ApiError, requireChatPair, requireUser, responseError, validText } from '@/lib/api'
import { changeStore, id, now, publicUser, readStore } from '@/lib/local-store'

export async function POST(req: Request) {
  try {
    const user = await requireUser()
    const body = await req.json()
    const content = validText(body.content, 'Message', 2000)
    if (typeof body.eventId !== 'string' || typeof body.receiverId !== 'string') throw new ApiError('Event and recipient are required')
    const message = await changeStore(store => {
      requireChatPair(store, body.eventId, user.userId, body.receiverId)
      const message = { id: id(), eventId: body.eventId as string, senderId: user.userId, receiverId: body.receiverId as string, content, createdAt: now(), read: false }
      store.messages.push(message)
      return message
    })
    return Response.json({ data: message })
  } catch (error) { return responseError(error) }
}

export async function GET(req: Request) {
  try {
    const user = await requireUser()
    const requestedId = new URL(req.url).searchParams.get('userId')
    if (requestedId && requestedId !== user.userId) throw new ApiError('Forbidden', 403)
    const store = await readStore()
    const messages = store.messages.filter(m => m.senderId === user.userId || m.receiverId === user.userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const threads = new Map<string, unknown>()
    for (const message of messages) {
      const otherId = message.senderId === user.userId ? message.receiverId : message.senderId
      const key = `${message.eventId}::${otherId}`
      if (threads.has(key)) continue
      const other = store.users.find(u => u.id === otherId)
      const event = store.events.find(e => e.id === message.eventId)
      if (other && event) threads.set(key, { key, eventId: event.id, eventTitle: event.title, otherUser: publicUser(other), lastMessage: message.content, lastAt: message.createdAt })
    }
    return Response.json({ data: [...threads.values()] })
  } catch (error) { return responseError(error) }
}

import { ApiError, requireChatPair, requireUser, responseError } from '@/lib/api'
import { changeStore, readStore } from '@/lib/local-store'

type Context = { params: Promise<{ eventId: string; otherUserId: string }> }

export async function GET(req: Request, { params }: Context) {
  try {
    const user = await requireUser()
    const requestedId = new URL(req.url).searchParams.get('currentUserId')
    if (requestedId && requestedId !== user.userId) throw new ApiError('Forbidden', 403)
    const { eventId, otherUserId } = await params
    const store = await readStore()
    requireChatPair(store, eventId, user.userId, otherUserId)
    const data = store.messages.filter(m => m.eventId === eventId && ((m.senderId === user.userId && m.receiverId === otherUserId) || (m.senderId === otherUserId && m.receiverId === user.userId))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(m => ({ ...m, sender: { name: store.users.find(u => u.id === m.senderId)?.name || 'User' } }))
    return Response.json({ data })
  } catch (error) { return responseError(error) }
}

export async function PATCH(_req: Request, { params }: Context) {
  try {
    const user = await requireUser()
    const { eventId, otherUserId } = await params
    await changeStore(store => {
      requireChatPair(store, eventId, user.userId, otherUserId)
      for (const message of store.messages) if (message.eventId === eventId && message.senderId === otherUserId && message.receiverId === user.userId) message.read = true
    })
    return Response.json({ success: true })
  } catch (error) { return responseError(error) }
}

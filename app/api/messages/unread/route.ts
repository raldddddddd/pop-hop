import { requireUser, responseError } from '@/lib/api'
import { readStore } from '@/lib/local-store'

export async function GET() {
  try {
    const user = await requireUser()
    return Response.json({ unreadCount: (await readStore()).messages.filter(m => m.receiverId === user.userId && !m.read).length })
  } catch (error) { return responseError(error) }
}

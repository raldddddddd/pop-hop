import { requireUser, responseError } from '@/lib/api'
import { changeStore, readStore } from '@/lib/local-store'

export async function GET() {
  try {
    const user = await requireUser()
    const notifications = (await readStore()).notifications.filter(n => n.userId === user.userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return Response.json({ data: notifications.slice(0, 100), unreadCount: notifications.filter(n => !n.readAt).length })
  } catch (error) { return responseError(error) }
}

export async function PATCH() {
  try {
    const user = await requireUser()
    await changeStore(store => { for (const notification of store.notifications) if (notification.userId === user.userId && !notification.readAt) notification.readAt = new Date().toISOString() })
    return Response.json({ success: true })
  } catch (error) { return responseError(error) }
}

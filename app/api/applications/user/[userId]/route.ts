import { ApiError, requireUser, responseError } from '@/lib/api'
import { applicationView, readStore } from '@/lib/local-store'
import { isEventCurrent } from '@/lib/event-time'

export async function GET(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const user = await requireUser('VENDOR')
    const { userId } = await params
    if (user.userId !== userId) throw new ApiError('Forbidden', 403)
    const query = new URL(req.url).searchParams
    const page = Number(query.get('page') || 1)
    if (!Number.isInteger(page) || page < 1) throw new ApiError('Invalid page')
    const store = await readStore()
    const all = store.applications.filter(a => a.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    if (query.get('all') === '1') return Response.json({ data: all.map(a => applicationView(store, a)), total: all.length, hasMore: false })
    const active = (a: typeof all[number]) => {
      const event = store.events.find(e => e.id === a.eventId)
      return event && event.status !== 'CANCELLED' && a.status !== 'WITHDRAWN' && isEventCurrent(event)
    }
    const filtered = query.get('tab') === 'history' ? all.filter(a => !active(a)) : query.get('tab') === 'active' ? all.filter(active) : all
    const limit = 5
    return Response.json({ data: filtered.slice((page - 1) * limit, page * limit).map(a => applicationView(store, a)), total: filtered.length, overallTotal: all.length, hasMore: page * limit < filtered.length })
  } catch (error) { return responseError(error) }
}

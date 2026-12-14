import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { applicationView, readStore } from '@/lib/local-store'

export async function GET(req: Request, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser('ORGANIZER')
    const { eventId } = await params
    const store = await readStore()
    requireEvent(store, eventId, user)
    const all = store.applications.filter(a => a.eventId === eventId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const query = new URL(req.url).searchParams
    if (query.get('all') === '1') return Response.json({ data: all.map(a => applicationView(store, a, true)), total: all.length, hasMore: false })
    const page = Number(query.get('page') || 1)
    if (!Number.isInteger(page) || page < 1) throw new ApiError('Invalid page')
    const limit = 5
    return Response.json({ data: all.slice((page - 1) * limit, page * limit).map(a => applicationView(store, a, true)), total: all.length, hasMore: page * limit < all.length })
  } catch (error) { return responseError(error) }
}

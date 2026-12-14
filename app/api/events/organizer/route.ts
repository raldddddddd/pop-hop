import { requireUser, responseError } from '@/lib/api'
import { eventView, manages, readStore } from '@/lib/local-store'

export async function GET() {
  try {
    const user = await requireUser('ORGANIZER')
    const store = await readStore()
    return Response.json(store.events.filter(e => manages(e, user)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(e => eventView(store, e)))
  } catch (error) { return responseError(error) }
}

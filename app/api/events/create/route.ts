import { createEvent } from '@/services/event.service'
import { requireUser, responseError } from '@/lib/api'

export async function POST(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    return Response.json(await createEvent(await req.json(), user.userId))
  } catch (error) { return responseError(error) }
}

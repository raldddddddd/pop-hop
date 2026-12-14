import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { changeStore } from '@/lib/local-store'

export async function PATCH(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const { boothId, x, y } = await req.json()
    if (typeof boothId !== 'string' || (x !== null && (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 100)) || (y !== null && (typeof y !== 'number' || !Number.isFinite(y) || y < 0 || y > 100)) || (x === null) !== (y === null)) throw new ApiError('Invalid booth position')
    const booth = await changeStore(store => {
      const booth = store.booths.find(item => item.id === boothId)
      if (!booth) throw new ApiError('Booth not found', 404)
      const event = requireEvent(store, booth.eventId, user)
      if (!event.floorPlanUrl) throw new ApiError('Upload a floor plan first')
      booth.x = x === null ? undefined : x
      booth.y = y === null ? undefined : y
      return { id: booth.id, x: booth.x ?? null, y: booth.y ?? null }
    })
    return Response.json(booth)
  } catch (error) { return responseError(error) }
}

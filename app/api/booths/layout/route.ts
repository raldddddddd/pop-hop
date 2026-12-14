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

export async function PUT(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const { boothId, type, categoryId, price, details, width, depth } = await req.json()
    if (typeof boothId !== 'string' || typeof type !== 'string' || type.trim().length > 50 || typeof details !== 'string' || details.trim().length > 200 || typeof price !== 'number' || !Number.isFinite(price) || price < 0 || price > 1000000 || Math.abs(price * 100 - Math.round(price * 100)) > 1e-6) throw new ApiError('Invalid booth details')
    if ((width === undefined) !== (depth === undefined) || (width === null) !== (depth === null) || (width !== undefined && width !== null && (typeof width !== 'number' || typeof depth !== 'number' || !Number.isFinite(width) || !Number.isFinite(depth) || width < 0.1 || depth < 0.1 || width > 100 || depth > 100))) throw new ApiError('Enter both booth dimensions in meters, or leave both blank')
    const booth = await changeStore(store => {
      const booth = store.booths.find(item => item.id === boothId)
      if (!booth) throw new ApiError('Booth not found', 404)
      const event = requireEvent(store, booth.eventId, user)
      if (categoryId !== undefined && categoryId !== null && (typeof categoryId !== 'string' || !event.boothCategories?.some(item => item.id === categoryId))) throw new ApiError('Category not found', 404)
      if (store.bookings.some(booking => booking.boothId === booth.id) && price !== (booth.price ?? store.events.find(event => event.id === booth.eventId)?.price)) throw new ApiError('Price cannot change after this booth is booked')
      if (categoryId !== undefined) booth.categoryId = categoryId || undefined
      booth.type = booth.categoryId ? undefined : type.trim() || undefined
      booth.price = price
      if (width !== undefined) {
        booth.width = width === null ? undefined : width
        booth.depth = depth === null ? undefined : depth
      }
      booth.details = details.trim() || undefined
      return booth
    })
    return Response.json(booth)
  } catch (error) { return responseError(error) }
}

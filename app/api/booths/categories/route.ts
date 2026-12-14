import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { changeStore, id } from '@/lib/local-store'

function categoryInput(data: Record<string, unknown>) {
  const name = typeof data.name === 'string' ? data.name.trim() : ''
  const { width, depth } = data
  if (!name || name.length > 50) throw new ApiError('Enter a category name of 1–50 characters')
  if (typeof width !== 'number' || typeof depth !== 'number' || !Number.isFinite(width) || !Number.isFinite(depth) || width < 0.1 || depth < 0.1 || width > 100 || depth > 100) throw new ApiError('Enter valid width and depth in meters')
  return { name, width, depth }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const { eventId, ...data } = await req.json()
    const input = categoryInput(data)
    const category = await changeStore(store => {
      const event = requireEvent(store, eventId, user)
      if (event.boothCategories?.some(item => item.name.toLowerCase() === input.name.toLowerCase())) throw new ApiError('A category with this name already exists')
      const category = { id: id(), ...input }
      event.boothCategories = [...(event.boothCategories || []), category]
      return category
    })
    return Response.json(category)
  } catch (error) { return responseError(error) }
}

export async function PUT(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const { eventId, categoryId, ...data } = await req.json()
    const input = categoryInput(data)
    const category = await changeStore(store => {
      const event = requireEvent(store, eventId, user)
      const category = event.boothCategories?.find(item => item.id === categoryId)
      if (!category) throw new ApiError('Category not found', 404)
      if (event.boothCategories?.some(item => item.id !== categoryId && item.name.toLowerCase() === input.name.toLowerCase())) throw new ApiError('A category with this name already exists')
      Object.assign(category, input)
      return category
    })
    return Response.json(category)
  } catch (error) { return responseError(error) }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const { eventId, categoryId, from, to } = await req.json()
    const count = await changeStore(store => {
      const event = requireEvent(store, eventId, user)
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to > event.boothLimit) throw new ApiError('Invalid booth number range')
      if (typeof categoryId !== 'string' || !event.boothCategories?.some(item => item.id === categoryId)) throw new ApiError('Category not found', 404)
      const booths = store.booths.filter(booth => booth.eventId === event.id && booth.number >= from && booth.number <= to)
      for (const booth of booths) {
        booth.categoryId = categoryId
        booth.type = undefined
        booth.width = undefined
        booth.depth = undefined
      }
      return booths.length
    })
    return Response.json({ count })
  } catch (error) { return responseError(error) }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const { eventId, categoryId } = await req.json()
    await changeStore(store => {
      const event = requireEvent(store, eventId, user)
      const category = event.boothCategories?.find(item => item.id === categoryId)
      if (!category) throw new ApiError('Category not found', 404)
      for (const booth of store.booths) if (booth.eventId === event.id && booth.categoryId === categoryId) {
        booth.categoryId = undefined
        booth.type = category.name
        booth.width ??= category.width
        booth.depth ??= category.depth
      }
      event.boothCategories = event.boothCategories?.filter(item => item.id !== categoryId)
    })
    return Response.json({ ok: true })
  } catch (error) { return responseError(error) }
}

import { ApiError, validImageReference, validText } from '@/lib/api'
import { changeStore, Event, id, manages, now } from '@/lib/local-store'

export function eventInput(data: Record<string, unknown>, draft = false) {
  const title = validText(data.title, 'Title', 150)
  if ((!draft || data.date) && (typeof data.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.date))) throw new ApiError('Invalid event date')
  const parsed = data.date ? new Date(`${data.date}T12:00:00+08:00`) : null
  if (parsed && (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== data.date)) throw new ApiError('Invalid event date')
  const date = parsed?.toISOString() || ''
  const price = Number(data.price || 0)
  if (!Number.isFinite(price) || price < 0 || Math.abs(price * 100 - Math.round(price * 100)) > 1e-6) throw new ApiError('Invalid price')
  const boothLimit = Number(data.boothLimit || 0)
  if (!Number.isInteger(boothLimit) || boothLimit < (draft ? 0 : 1) || boothLimit > 500) throw new ApiError('Booth limit must be between 1 and 500')
  const durationDays = Number(data.durationDays || 1)
  if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 30) throw new ApiError('Duration must be between 1 and 30 days')
  const startTime = String(data.startTime || '')
  const endTime = String(data.endTime || '')
  if ((startTime && !/^\d{2}:\d{2}$/.test(startTime)) || (endTime && !/^\d{2}:\d{2}$/.test(endTime)) || (startTime && endTime && endTime <= startTime)) throw new ApiError('Invalid event time')
  const optionalDate = (value: unknown, name: string) => {
    if (!value) return ''
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T12:00:00+08:00`)) || new Date(`${value}T12:00:00+08:00`).toISOString().slice(0, 10) !== value) throw new ApiError(`Invalid ${name}`)
    return value
  }
  const optionalTime = (value: unknown, name: string) => {
    if (!value) return ''
    if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new ApiError(`Invalid ${name}`)
    return value
  }
  const applicationDeadline = optionalDate(data.applicationDeadline, 'application deadline')
  const decisionDate = optionalDate(data.decisionDate, 'decision date')
  const paymentDeadline = optionalDate(data.paymentDeadline, 'payment deadline')
  if (applicationDeadline && date && applicationDeadline > String(data.date)) throw new ApiError('Application deadline must be on or before the event')
  if (decisionDate && applicationDeadline && decisionDate < applicationDeadline) throw new ApiError('Decision date must follow the application deadline')
  if (paymentDeadline && date && paymentDeadline > String(data.date)) throw new ApiError('Payment deadline must be on or before the event')
  if (paymentDeadline && decisionDate && paymentDeadline < decisionDate) throw new ApiError('Payment deadline must follow the decision date')
  const optionalText = (value: unknown, max: number) => String(value || '').trim().slice(0, max)
  const eligibleCategories = data.eligibleCategories || []
  if (!Array.isArray(eligibleCategories) || eligibleCategories.length > 8 || eligibleCategories.some(value => typeof value !== 'string' || !['Thrift', 'Food', 'Handmade', 'Accessories', 'Plants', 'Art', 'Vintage', 'Other'].includes(value))) throw new ApiError('Invalid product categories')
  return { title, date, price, boothLimit, durationDays, startTime, endTime,
    description: String(data.description || '').trim().slice(0, 5000),
    address: String(data.address || '').trim().slice(0, 300), imageUrl: validImageReference(data.imageUrl, 'image'), floorPlanUrl: validImageReference(data.floorPlanUrl, 'floor plan'),
    applicationDeadline, decisionDate, paymentDeadline,
    setupTime: optionalTime(data.setupTime, 'setup time'), packDownTime: optionalTime(data.packDownTime, 'pack-down time'),
    inclusions: optionalText(data.inclusions, 500), allowedProducts: optionalText(data.allowedProducts, 1000), restrictedProducts: optionalText(data.restrictedProducts, 1000), eligibleCategories: eligibleCategories as string[], paymentDetails: optionalText(data.paymentDetails, 1000), cancellationPolicy: optionalText(data.cancellationPolicy, 1000), venueInstructions: optionalText(data.venueInstructions, 1000), requiredDocumentLabel: optionalText(data.requiredDocumentLabel, 100) }
}

export async function createEvent(data: Record<string, unknown>, organizerId: string) {
  const input = eventInput(data, true)
  return changeStore(store => {
    const source = data.copyFrom ? store.events.find(event => event.id === data.copyFrom) : null
    if (data.copyFrom && (!source || !manages(source, { userId: organizerId, role: 'ORGANIZER' }))) throw new ApiError('Source event not found', 404)
    const event: Event = { ...input, id: id(), organizerId, status: 'DRAFT', createdAt: now(), collaboratorIds: [] }
    const categories = (source?.boothCategories || []).map(category => ({ ...category, id: id() }))
    const categoryIds = new Map((source?.boothCategories || []).map((category, index) => [category.id, categories[index].id]))
    event.boothCategories = categories
    store.events.push(event)
    for (let number = 1; number <= event.boothLimit; number++) {
      const original = source && store.booths.find(booth => booth.eventId === source.id && booth.number === number)
      store.booths.push({ id: id(), eventId: event.id, number, vendorId: null, ...(original ? { type: original.type, categoryId: original.categoryId ? categoryIds.get(original.categoryId) : undefined, price: original.price, width: original.width, depth: original.depth, details: original.details, ...(source.floorPlanUrl === event.floorPlanUrl ? { x: original.x, y: original.y } : {}) } : {}) })
    }
    return event
  })
}

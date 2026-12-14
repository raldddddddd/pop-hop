import { getUserFromServer } from '@/lib/auth-server'
import { Event, manages, Store } from '@/lib/local-store'

export class ApiError extends Error {
  constructor(message: string, public status = 400) { super(message) }
}

export function responseError(error: unknown) {
  if (error instanceof ApiError) return new Response(error.message, { status: error.status })
  console.error(error)
  return new Response('Internal server error', { status: 500 })
}

export async function requireUser(role?: 'VENDOR' | 'ORGANIZER') {
  const user = await getUserFromServer()
  if (!user) throw new ApiError('Unauthorized', 401)
  if (role && user.role !== role) throw new ApiError('Forbidden', 403)
  return user
}

export function requireEvent(store: Store, eventId: string, user: { userId: string; role: string }) {
  const event = store.events.find(e => e.id === eventId)
  if (!event) throw new ApiError('Event not found', 404)
  if (!manages(event, user)) throw new ApiError('Forbidden', 403)
  return event
}

export function validText(value: unknown, name: string, max = 5000) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new ApiError(`${name} is required and must be at most ${max} characters`)
  return value.trim()
}

export function validUrl(value: unknown, name: string, optional = true) {
  if ((value === undefined || value === null || value === '') && optional) return ''
  if (typeof value !== 'string') throw new ApiError(`Invalid ${name}`)
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error()
    return url.toString()
  } catch { throw new ApiError(`Invalid ${name}`) }
}

export function validImageReference(value: unknown, name: string) {
  if (typeof value === 'string' && /^\/api\/media\/[0-9a-f-]{36}\.(png|jpg|webp)$/.test(value)) return value
  return validUrl(value, name)
}

export function eventParticipant(store: Store, event: Event, userId: string) {
  return event.organizerId === userId || event.collaboratorIds.includes(userId) || store.applications.some(a => a.eventId === event.id && a.userId === userId)
}

export function requireChatPair(store: Store, eventId: string, firstId: string, secondId: string) {
  const event = store.events.find(e => e.id === eventId)
  if (!event) throw new ApiError('Event not found', 404)
  const managers = [event.organizerId, ...event.collaboratorIds]
  const vendorIds = store.applications.filter(a => a.eventId === eventId).map(a => a.userId)
  if (!((managers.includes(firstId) && vendorIds.includes(secondId)) || (managers.includes(secondId) && vendorIds.includes(firstId)))) throw new ApiError('Forbidden', 403)
}

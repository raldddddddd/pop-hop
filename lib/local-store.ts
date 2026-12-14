import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { prisma } from '@/lib/prisma'
import { eventDays } from '@/lib/event-time'

export type Role = 'VENDOR' | 'ORGANIZER'
export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED'
export type ApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WAITLISTED' | 'WITHDRAWN'

export type User = { id: string; email: string; password: string; name: string; role: Role; createdAt: string }
export type BoothCategory = { id: string; name: string; width: number; depth: number }
export type Event = { id: string; title: string; description: string; date: string; boothLimit: number; price: number; organizerId: string; status: EventStatus; address: string; imageUrl: string; floorPlanUrl?: string; startTime: string; endTime: string; durationDays: number; createdAt: string; collaboratorIds: string[]; boothCategories?: BoothCategory[]; applicationDeadline?: string; decisionDate?: string; boothWidth?: number; boothDepth?: number; inclusions?: string; setupTime?: string; packDownTime?: string; allowedProducts?: string; restrictedProducts?: string; eligibleCategories?: string[]; paymentDetails?: string; paymentDeadline?: string; cancellationPolicy?: string; venueInstructions?: string; requiredDocumentLabel?: string }
export type Application = { id: string; userId: string; eventId: string; status: ApplicationStatus; createdAt: string; boothId: string | null; dates?: string[]; requestedDates?: string[]; dateChangeRequestedAt?: string; paymentDueDate?: string; paymentReminderDay?: string; paymentProof: string | null; paymentFile: string | null; paymentStatus: 'UNPAID' | 'PENDING' | 'VERIFIED' | 'REJECTED'; paymentReference?: string; paymentSubmittedAt?: string; paymentVerifiedAt?: string; paymentAmount?: number; paymentHistory?: { amount: number; reference?: string; proofFile: string; submittedAt: string; verifiedAt: string }[]; refundStatus?: 'PENDING' | 'REFUNDED'; refundAmount?: number; refundAt?: string; organizerRating: number | null; organizerFeedback: string | null; category?: string; plannedProducts?: string; setupNeeds?: string[]; setupNotes?: string; documentFile?: string | null; documentName?: string | null; decisionNote?: string; rulesAcceptedAt?: string }
export type Booth = { id: string; eventId: string; number: number; vendorId: string | null; x?: number; y?: number; type?: string; categoryId?: string; price?: number; width?: number; depth?: number; details?: string }
export type BoothBooking = { boothId: string; eventId: string; userId: string; date: string; checkedInAt?: string }
export type Notification = { id: string; userId: string; title: string; content: string; href: string; createdAt: string; readAt?: string }
export type Announcement = { id: string; eventId: string; title: string; content: string; createdAt: string }
export type Message = { id: string; eventId: string; senderId: string; receiverId: string; content: string; createdAt: string; read: boolean }
export type VendorProfile = { id: string; userId: string; shopName: string; description: string; productType: string; address: string; socialLinks: string; imageUrl: string; shortIntro?: string; products?: string; productImages?: string[]; boothImage?: string; city?: string; contactName?: string; contactPhone?: string; instagram?: string; facebook?: string; website?: string }
export type OrganizerProfile = { id: string; userId: string; organizationName: string; description: string; city: string; contactEmail: string; contactPhone: string; logoUrl: string; instagram: string; facebook: string; website: string }
export type Store = { users: User[]; events: Event[]; applications: Application[]; booths: Booth[]; bookings: BoothBooking[]; notifications: Notification[]; announcements: Announcement[]; messages: Message[]; vendorProfiles: VendorProfile[]; organizerProfiles: OrganizerProfile[] }

const empty = (): Store => ({ users: [], events: [], applications: [], booths: [], bookings: [], notifications: [], announcements: [], messages: [], vendorProfiles: [], organizerProfiles: [] })
function normalizeStore(data: Partial<Store>): Store {
  const store = { ...empty(), ...data }
  for (const event of store.events) {
    if (event.boothWidth && event.boothDepth) for (const booth of store.booths) {
      if (booth.eventId === event.id && booth.width === undefined && booth.depth === undefined) {
        booth.width = event.boothWidth
        booth.depth = event.boothDepth
      }
    }
    delete event.boothWidth
    delete event.boothDepth
  }
  if (!data.bookings) for (const booth of store.booths) {
    if (booth.vendorId) {
      const event = store.events.find(e => e.id === booth.eventId)
      if (event) for (const date of eventDays(event)) store.bookings.push({ boothId: booth.id, eventId: event.id, userId: booth.vendorId, date })
      booth.vendorId = null
    }
  }
  return store
}
export function notify(store: Store, userId: string, title: string, content: string, href: string) {
  store.notifications.push({ id: id(), userId, title, content, href, createdAt: now() })
}
async function sendNewEmails(store: Store, start: number) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || !process.env.APP_URL) return
  const items = store.notifications.slice(start).map(notification => ({ notification, recipient: store.users.find(user => user.id === notification.userId)?.email })).filter(item => item.recipient)
  for (let index = 0; index < items.length; index += 100) {
    const batch = items.slice(index, index + 100)
    try {
      const response = await fetch('https://api.resend.com/emails/batch', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `pop-hop/${batch[0].notification.id}` },
        body: JSON.stringify(batch.map(({ notification, recipient }) => ({ from: process.env.EMAIL_FROM, to: [recipient], subject: notification.title, text: `${notification.content}\n\n${new URL(notification.href, process.env.APP_URL)}` }))),
        signal: AbortSignal.timeout(5000),
      })
      if (!response.ok) console.error('Notification email failed', response.status)
    } catch (error) { console.error('Notification email failed', error) }
  }
}
export const directory = process.env.POP_HOP_DATA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), '.local-data')
const file = path.join(directory, 'state.json')
let pending: Promise<unknown> = Promise.resolve()

export const id = () => randomUUID()
export const now = () => new Date().toISOString()
export const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

export function amountDue(store: Store, application: Application) {
  const event = store.events.find(item => item.id === application.eventId)
  if (!event || event.status === 'CANCELLED' || application.status !== 'APPROVED') return 0
  if (!event.floorPlanUrl) return money(event.price)
  const bookings = store.bookings.filter(booking => booking.eventId === event.id && booking.userId === application.userId)
  if (!bookings.length && application.paymentStatus === 'PENDING' && application.paymentProof) return money(event.price)
  return money(bookings.reduce((total, booking) => total + (store.booths.find(booth => booth.id === booking.boothId)?.price ?? event.price), 0))
}

export function balanceDue(store: Store, application: Application) {
  return Math.max(0, money(amountDue(store, application) - ((application.paymentAmount || 0) - (application.refundAmount || 0))))
}

export function refundableAmount(store: Store, application: Application) {
  return Math.max(0, money((application.paymentAmount || 0) - (application.refundAmount || 0) - amountDue(store, application)))
}

export async function readStore(): Promise<Store> {
  if (process.env.DATABASE_URL) {
    const state = await prisma.appState.findUnique({ where: { id: 1 } })
    return state ? normalizeStore(state.data as Store) : empty()
  }
  if (process.env.NODE_ENV === 'production') throw new Error('DATABASE_URL is required in production')
  try {
    return normalizeStore(JSON.parse(await readFile(file, 'utf8')))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return empty()
    throw error
  }
}

export function changeStore<T>(change: (store: Store, saveFile: (key: string, bytes: Buffer) => Promise<void>) => T | Promise<T>): Promise<T> {
  // shortcut: one locked JSON row suits small markets; use relational tables when indexed queries or higher write volume are needed.
  if (process.env.DATABASE_URL) return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(7192026)`
    const state = await tx.appState.findUnique({ where: { id: 1 } })
    const store = state ? normalizeStore(state.data as Store) : empty()
    const before = store.notifications.length
    const value = await change(store, async (key, bytes) => { await tx.storedFile.upsert({ where: { key }, create: { key, data: bytes }, update: { data: bytes } }) })
    await tx.appState.upsert({ where: { id: 1 }, create: { id: 1, data: store }, update: { data: store } })
    return { value, store, before }
  }, { timeout: 20000 }).then(async ({ value, store, before }) => { await sendNewEmails(store, before); return value })
  if (process.env.NODE_ENV === 'production') return Promise.reject(new Error('DATABASE_URL is required in production'))
  // shortcut: this queue is process-local; use shared storage before running multiple server processes.
  const result = pending.then(async () => {
    const store = await readStore()
    const before = store.notifications.length
    const value = await change(store, async (key, bytes) => {
      const target = path.join(directory, key)
      await mkdir(path.dirname(target), { recursive: true, mode: 0o700 })
      await writeFile(target, bytes, { mode: 0o600 })
    })
    await mkdir(directory, { recursive: true, mode: 0o700 })
    const temp = path.join(directory, `${id()}.tmp`)
    await writeFile(temp, JSON.stringify(store, null, 2), { mode: 0o600 })
    await rename(temp, file)
    await sendNewEmails(store, before)
    return value
  })
  pending = result.catch(() => undefined)
  return result
}

export function publicUser(user: User) {
  return { id: user.id, name: user.name, email: user.email, role: user.role }
}

export function manages(event: Event, user: { userId: string; role: string }) {
  return user.role === 'ORGANIZER' && (event.organizerId === user.userId || event.collaboratorIds.includes(user.userId))
}

export function eventView(store: Store, event: Event) {
  const applications = store.applications.filter(a => a.eventId === event.id)
  return { ...event, applications: applications.map(a => ({ status: a.status, paymentStatus: a.paymentStatus, amountDue: amountDue(store, a), paymentAmount: (a.paymentAmount || 0) - (a.refundAmount || 0) })), _count: { applications: applications.length }, collaborators: event.collaboratorIds.map(id => store.users.find(u => u.id === id)).filter((u): u is User => Boolean(u)).map(publicUser) }
}

export function applicationView(store: Store, application: Application, includeUser = false) {
  const event = store.events.find(e => e.id === application.eventId)
  const booth = store.booths.find(b => b.id === application.boothId)
  const user = store.users.find(u => u.id === application.userId)
  return { ...application, amountDue: amountDue(store, application), balanceDue: balanceDue(store, application), paymentFile: undefined, paymentHistory: undefined, documentFile: undefined, documentUrl: application.documentFile ? `/api/applications/document/${application.id}` : null, event: event && !includeUser && application.status !== 'APPROVED' ? { ...event, paymentDetails: '' } : event, booth: booth ? { id: booth.id, number: booth.number } : null, bookings: store.bookings.filter(b => b.eventId === application.eventId && b.userId === application.userId).map(b => ({ date: b.date, number: store.booths.find(booth => booth.id === b.boothId)?.number, checkedInAt: b.checkedInAt })), ...(includeUser && user ? { user: { ...publicUser(user), vendorProfile: store.vendorProfiles.find(p => p.userId === user.id) || null } } : {}) }
}

export function boothView(store: Store, booth: Booth, date: string) {
  const booking = store.bookings.find(b => b.boothId === booth.id && b.date === date)
  const vendor = store.users.find(u => u.id === booking?.userId)
  const category = store.events.find(event => event.id === booth.eventId)?.boothCategories?.find(item => item.id === booth.categoryId)
  return { ...booth, type: category?.name || booth.type, width: booth.width ?? category?.width, depth: booth.depth ?? category?.depth, widthOverride: booth.width ?? null, depthOverride: booth.depth ?? null, vendorId: vendor?.id || null, vendor: vendor ? { id: vendor.id, name: vendor.name } : null, checkedInAt: booking?.checkedInAt || null }
}

export function promoteWaitlist(store: Store, eventId: string) {
  const event = store.events.find(e => e.id === eventId)
  if (!event) return
  const next = store.applications.filter(a => a.eventId === eventId && a.status === 'WAITLISTED').sort((a, b) => a.createdAt.localeCompare(b.createdAt)).find(a => (a.dates || eventDays(event)).every(date => store.applications.filter(other => other.eventId === eventId && other.status === 'APPROVED' && (other.dates || eventDays(event)).includes(date)).length < event.boothLimit))
  if (next) { next.status = 'PENDING'; notify(store, next.userId, 'Waitlist update', `${event.title}: A space opened. Your application is back in review.`, '/dashboard/vendor') }
}

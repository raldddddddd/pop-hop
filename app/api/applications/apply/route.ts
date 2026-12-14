import { ApiError, requireUser, responseError } from '@/lib/api'
import { changeStore, id, now, notify } from '@/lib/local-store'
import { eventDays, isEventCurrent, isTodayOrLaterInManila } from '@/lib/event-time'

const setupOptions = ['Electricity', 'Table', 'Tent', 'Water', 'Extra space', 'Vehicle access']

export async function POST(req: Request) {
  try {
    const user = await requireUser('VENDOR')
    if (Number(req.headers.get('content-length') || 0) > 6 * 1024 * 1024) throw new ApiError('Application is too large', 413)
    const multipart = req.headers.get('content-type')?.includes('multipart/form-data')
    const form = multipart ? await req.formData() : null
    const body = form ? null : await req.json()
    const eventId = form ? form.get('eventId') : body.eventId
    if (typeof eventId !== 'string') throw new ApiError('Event required')
    const plannedProducts = String(form ? form.get('plannedProducts') || '' : body.plannedProducts || '').trim()
    const category = String(form ? form.get('category') || '' : body.category || '').trim()
    const setupNotes = String(form ? form.get('setupNotes') || '' : body.setupNotes || '').trim()
    const setupNeeds = form ? form.getAll('setupNeeds') : body.setupNeeds || []
    const requestedDates = form ? form.getAll('dates').length ? form.getAll('dates') : undefined : body.dates
    const rulesAccepted = form ? form.get('rulesAccepted') === 'true' : body.rulesAccepted === true
    const document = form?.get('document')
    if (plannedProducts.length > 1000 || setupNotes.length > 1000 || (category && !['Thrift', 'Food', 'Handmade', 'Accessories', 'Plants', 'Art', 'Vintage', 'Other'].includes(category)) || !Array.isArray(setupNeeds) || setupNeeds.some(item => typeof item !== 'string' || !setupOptions.includes(item))) throw new ApiError('Invalid application details')
    let documentBytes: Buffer | null = null
    let documentExtension = ''
    if (document instanceof File && document.size) {
      if (document.size > 5 * 1024 * 1024) throw new ApiError('Document must be up to 5 MB')
      documentBytes = Buffer.from(await document.arrayBuffer())
      documentExtension = documentBytes.toString('ascii', 0, 4) === '%PDF' ? 'pdf'
        : documentBytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ? 'png'
        : documentBytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) ? 'jpg' : ''
      if (!documentExtension) throw new ApiError('Use a PDF, PNG, or JPG document')
    }
    const application = await changeStore(async (store, saveFile) => {
      const event = store.events.find(e => e.id === eventId)
      if (!event || event.status !== 'PUBLISHED' || !isEventCurrent(event) || (event.applicationDeadline && !isTodayOrLaterInManila(event.applicationDeadline))) throw new ApiError('Event is not open for applications', 400)
      if (store.applications.some(a => a.eventId === eventId && a.userId === user.userId)) throw new ApiError('You already applied to this event', 409)
      const profile = store.vendorProfiles.find(item => item.userId === user.userId)
      if (!profile?.shopName || !profile.products) throw new ApiError('Complete your vendor profile before applying')
      if (event.eligibleCategories?.length && !event.eligibleCategories.includes(category)) throw new ApiError('Choose an eligible product category')
      if (event.requiredDocumentLabel && !documentBytes) throw new ApiError(`${event.requiredDocumentLabel} is required`)
      if ((event.cancellationPolicy || event.restrictedProducts) && !rulesAccepted) throw new ApiError('Accept the event rules before applying')
      const dates = requestedDates === undefined ? eventDays(event).filter(date => isTodayOrLaterInManila(date)) : requestedDates
      if (!Array.isArray(dates) || dates.length < 1 || dates.length > event.durationDays || new Set(dates).size !== dates.length || dates.some(date => typeof date !== 'string' || !eventDays(event).includes(date) || !isTodayOrLaterInManila(date))) throw new ApiError('Choose valid event days')
      const full = dates.some(date => store.applications.filter(a => a.eventId === eventId && a.status === 'APPROVED' && (a.dates || eventDays(event)).includes(date)).length >= event.boothLimit)
      const applicationId = id()
      const documentFile = documentBytes ? `${applicationId}.${documentExtension}` : null
      if (documentFile && documentBytes) {
        await saveFile(`documents/${documentFile}`, documentBytes)
      }
      const application = { id: applicationId, userId: user.userId, eventId, dates, status: full ? 'WAITLISTED' as const : 'PENDING' as const, createdAt: now(), boothId: null, paymentProof: null, paymentFile: null, paymentStatus: 'UNPAID' as const, organizerRating: null, organizerFeedback: null, category, plannedProducts, setupNeeds: setupNeeds as string[], setupNotes, documentFile, documentName: document instanceof File ? document.name.slice(0, 150) : null, rulesAcceptedAt: rulesAccepted ? now() : '' }
      store.applications.push(application)
      for (const organizerId of [event.organizerId, ...event.collaboratorIds]) notify(store, organizerId, 'New vendor application', `${profile.shopName} applied to ${event.title}.`, `/dashboard/organizer/applications/${event.id}`)
      return { ...application, documentFile: undefined }
    })
    return Response.json(application)
  } catch (error) { return responseError(error) }
}

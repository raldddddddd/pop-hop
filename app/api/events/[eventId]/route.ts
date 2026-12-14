import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { changeStore, id, manages, readStore } from '@/lib/local-store'
import { eventInput } from '@/services/event.service'
import { isTodayOrLaterInManila } from '@/lib/event-time'

export async function GET(_req: Request, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser()
    const { eventId } = await params
    const store = await readStore()
    const event = store.events.find(item => item.id === eventId)
    if (!event) throw new ApiError('Event not found', 404)
    if (!manages(event, user) && !store.applications.some(application => application.eventId === eventId && application.userId === user.userId && application.status === 'APPROVED')) throw new ApiError('Forbidden', 403)
    return Response.json(event)
  } catch (error) { return responseError(error) }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser('ORGANIZER')
    const { eventId } = await params
    const body = await req.json()
    const event = await changeStore(store => {
      const event = requireEvent(store, eventId, user)
      if (event.status === 'CANCELLED') throw new ApiError('Cancelled events cannot be edited')
      const canChangeBoothLimit = event.status === 'DRAFT' && !store.applications.some(application => application.eventId === event.id)
      const input = eventInput({ ...body, boothLimit: canChangeBoothLimit ? body.boothLimit : event.boothLimit }, event.status === 'DRAFT')
      if (store.applications.some(application => application.eventId === event.id) && (input.date !== event.date || input.durationDays !== event.durationDays)) throw new ApiError('Event dates cannot change after applications open')
      if (store.bookings.some(booking => booking.eventId === event.id) && input.floorPlanUrl !== event.floorPlanUrl) throw new ApiError('Floor plan cannot change after booths are booked')
      if (store.applications.some(application => application.eventId === event.id && application.status === 'APPROVED') && input.price !== event.price) throw new ApiError('Booth fee cannot change after vendors are approved')
      if (store.applications.some(application => application.eventId === event.id && application.status === 'APPROVED') && input.paymentDeadline !== (event.paymentDeadline || '') && (!input.paymentDeadline || input.paymentDeadline < (event.paymentDeadline || ''))) throw new ApiError('Payment deadline can only be extended after approval')
      if (event.status === 'PUBLISHED' && !isTodayOrLaterInManila(input.date)) throw new ApiError('Published events need an upcoming date')
      if (input.paymentDeadline && input.paymentDeadline !== event.paymentDeadline) for (const application of store.applications) if (application.eventId === event.id && application.status === 'APPROVED' && (!application.paymentDueDate || application.paymentDueDate === event.paymentDeadline)) { application.paymentDueDate = input.paymentDeadline; application.paymentReminderDay = undefined }
      if (canChangeBoothLimit && input.boothLimit !== event.boothLimit) {
        store.booths = store.booths.filter(booth => booth.eventId !== event.id || booth.number <= input.boothLimit)
        for (let number = event.boothLimit + 1; number <= input.boothLimit; number++) store.booths.push({ id: id(), eventId: event.id, number, vendorId: null })
      }
      Object.assign(event, input)
      return event
    })
    return Response.json(event)
  } catch (error) { return responseError(error) }
}

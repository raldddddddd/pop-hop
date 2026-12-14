import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { changeStore, notify, now } from '@/lib/local-store'

export async function POST(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const { applicationId, amount } = await req.json()
    const refund = await changeStore(store => {
      const application = store.applications.find(a => a.id === applicationId)
      if (!application) throw new ApiError('Application not found', 404)
      const event = requireEvent(store, application.eventId, user)
      if (application.refundStatus !== 'PENDING' || application.paymentStatus !== 'VERIFIED') throw new ApiError('No refund is pending')
      const refundAmount = Number(amount)
      if (!Number.isFinite(refundAmount) || refundAmount < 0 || refundAmount > (application.paymentAmount ?? event.price)) throw new ApiError('Invalid refund amount')
      application.refundStatus = 'REFUNDED'
      application.refundAmount = refundAmount
      application.refundAt = now()
      notify(store, application.userId, 'Refund recorded', `${event.title}: The organizer recorded a refund of ₱${refundAmount.toLocaleString('en-PH')}.`, '/dashboard/vendor')
      return { refundStatus: application.refundStatus, refundAmount, refundAt: application.refundAt }
    })
    return Response.json(refund)
  } catch (error) { return responseError(error) }
}

import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { changeStore, notify, now } from '@/lib/local-store'

export async function POST(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const { applicationId, status } = await req.json()
    if (status !== 'VERIFIED' && status !== 'REJECTED') throw new ApiError('Invalid payment status')
    const application = await changeStore(store => {
      const application = store.applications.find(a => a.id === applicationId)
      if (!application) throw new ApiError('Application not found', 404)
      requireEvent(store, application.eventId, user)
      if (application.status !== 'APPROVED' || application.paymentStatus !== 'PENDING' || !application.paymentFile) throw new ApiError('No payment proof is awaiting review')
      application.paymentStatus = status
      if (status === 'VERIFIED') {
        application.paymentAmount = store.events.find(e => e.id === application.eventId)?.price || 0
        application.paymentVerifiedAt = now()
      }
      const event = store.events.find(e => e.id === application.eventId)!
      notify(store, application.userId, status === 'VERIFIED' ? 'Payment verified' : 'Payment proof rejected', `${event.title}: ${status === 'VERIFIED' ? 'Your payment was verified.' : 'Please review and resubmit your payment proof.'}`, '/dashboard/vendor')
      return { id: application.id, paymentStatus: application.paymentStatus }
    })
    return Response.json(application)
  } catch (error) { return responseError(error) }
}

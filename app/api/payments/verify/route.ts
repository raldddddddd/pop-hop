import { ApiError, requireEvent, requireUser, responseError } from '@/lib/api'
import { balanceDue, changeStore, money, notify, now } from '@/lib/local-store'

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
      const remaining = balanceDue(store, application)
      if (status === 'VERIFIED' && remaining <= 0) throw new ApiError('No payment is due')
      application.paymentStatus = status
      if (status === 'VERIFIED') {
        application.paymentAmount = money((application.paymentAmount || 0) + remaining)
        application.paymentVerifiedAt = now()
        application.paymentHistory = [...(application.paymentHistory || []), { amount: remaining, reference: application.paymentReference, proofFile: application.paymentFile, submittedAt: application.paymentSubmittedAt || application.paymentVerifiedAt, verifiedAt: application.paymentVerifiedAt }]
      }
      const event = store.events.find(e => e.id === application.eventId)!
      notify(store, application.userId, status === 'VERIFIED' ? 'Payment verified' : 'Payment proof rejected', `${event.title}: ${status === 'VERIFIED' ? 'Your payment was verified.' : 'Please review and resubmit your payment proof.'}`, '/dashboard/vendor')
      return { id: application.id, paymentStatus: application.paymentStatus }
    })
    return Response.json(application)
  } catch (error) { return responseError(error) }
}

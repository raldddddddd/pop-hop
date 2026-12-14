import { ApiError, requireUser, responseError } from '@/lib/api'
import { changeStore, id, now, notify } from '@/lib/local-store'

const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

export async function POST(req: Request) {
  try {
    const user = await requireUser('VENDOR')
    if (Number(req.headers.get('content-length') || 0) > 6 * 1024 * 1024) throw new ApiError('Image is too large', 413)
    const form = await req.formData()
    const applicationId = form.get('applicationId')
    const paymentReference = String(form.get('paymentReference') || '').trim()
    const file = form.get('file')
    if (typeof applicationId !== 'string' || !(file instanceof File)) throw new ApiError('Application and image are required')
    if (paymentReference.length > 100) throw new ApiError('Payment reference is too long')
    const extension = extensions[file.type]
    if (!extension || file.size < 1 || file.size > 5 * 1024 * 1024) throw new ApiError('Use a JPG, PNG, or WebP image up to 5 MB')
    const bytes = Buffer.from(await file.arrayBuffer())
    const application = await changeStore(async (store, saveFile) => {
      const application = store.applications.find(a => a.id === applicationId)
      if (!application) throw new ApiError('Application not found', 404)
      if (application.userId !== user.userId) throw new ApiError('Forbidden', 403)
      const event = store.events.find(e => e.id === application.eventId)
      if (!event || event.status === 'CANCELLED' || application.status !== 'APPROVED') throw new ApiError('Only approved vendors can submit payment proof')
      if (application.paymentStatus === 'VERIFIED' || application.paymentStatus === 'PENDING') throw new ApiError('Payment proof has already been submitted')
      const name = `${id()}.${extension}`
      await saveFile(`proofs/${name}`, bytes)
      application.paymentFile = name
      application.paymentProof = `/api/payments/proof/${application.id}`
      application.paymentStatus = 'PENDING'
      application.paymentSubmittedAt = now()
      application.paymentReference = paymentReference
      for (const organizerId of [event.organizerId, ...event.collaboratorIds]) notify(store, organizerId, 'Payment proof submitted', `${store.users.find(u => u.id === user.userId)?.name || 'A vendor'} submitted payment proof for ${event.title}.`, `/dashboard/organizer/applications/${event.id}`)
      return { id: application.id, paymentProof: application.paymentProof, paymentStatus: application.paymentStatus }
    })
    return Response.json(application)
  } catch (error) { return responseError(error) }
}

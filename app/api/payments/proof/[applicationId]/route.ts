import path from 'node:path'
import { ApiError, requireUser, responseError } from '@/lib/api'
import { manages, readStore } from '@/lib/local-store'
import { loadFile } from '@/lib/stored-file'

export async function GET(_req: Request, { params }: { params: Promise<{ applicationId: string }> }) {
  try {
    const user = await requireUser()
    const { applicationId } = await params
    const store = await readStore()
    const application = store.applications.find(a => a.id === applicationId)
    if (!application || !application.paymentFile) throw new ApiError('Proof not found', 404)
    const event = store.events.find(e => e.id === application.eventId)
    if (application.userId !== user.userId && (!event || !manages(event, user))) throw new ApiError('Forbidden', 403)
    const name = path.basename(application.paymentFile)
    const bytes = await loadFile(`proofs/${name}`)
    const type = name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
    return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
  } catch (error) { return responseError(error) }
}

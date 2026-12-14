import path from 'node:path'
import { ApiError, requireUser, responseError } from '@/lib/api'
import { manages, readStore } from '@/lib/local-store'
import { loadFile } from '@/lib/stored-file'

export async function GET(_req: Request, { params }: { params: Promise<{ applicationId: string }> }) {
  try {
    const user = await requireUser()
    const { applicationId } = await params
    const store = await readStore()
    const application = store.applications.find(item => item.id === applicationId)
    if (!application?.documentFile) throw new ApiError('Document not found', 404)
    const event = store.events.find(item => item.id === application.eventId)
    if (application.userId !== user.userId && (!event || !manages(event, user))) throw new ApiError('Forbidden', 403)
    const bytes = await loadFile(`documents/${path.basename(application.documentFile)}`)
    const type = application.documentFile.endsWith('.pdf') ? 'application/pdf' : application.documentFile.endsWith('.png') ? 'image/png' : 'image/jpeg'
    return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': type, 'Content-Disposition': 'inline', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
  } catch (error) { return responseError(error) }
}

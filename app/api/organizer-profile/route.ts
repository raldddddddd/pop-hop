import { ApiError, requireUser, responseError, validImageReference, validUrl } from '@/lib/api'
import { changeStore, id, readStore } from '@/lib/local-store'

export async function GET() {
  try {
    const user = await requireUser('ORGANIZER')
    return Response.json({ data: (await readStore()).organizerProfiles.find(p => p.userId === user.userId) || null })
  } catch (error) { return responseError(error) }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser('ORGANIZER')
    const body = await req.json()
    if (body.contactEmail && (typeof body.contactEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.contactEmail))) throw new ApiError('Invalid contact email')
    const values = {
      organizationName: String(body.organizationName || '').trim().slice(0, 100),
      description: String(body.description || '').trim().slice(0, 2000),
      city: String(body.city || '').trim().slice(0, 100),
      contactEmail: String(body.contactEmail || '').trim().slice(0, 254),
      contactPhone: String(body.contactPhone || '').trim().slice(0, 30),
      logoUrl: validImageReference(body.logoUrl, 'logo'),
      instagram: validUrl(body.instagram, 'Instagram URL'),
      facebook: validUrl(body.facebook, 'Facebook URL'),
      website: validUrl(body.website, 'website URL'),
    }
    const profile = await changeStore(store => {
      let profile = store.organizerProfiles.find(p => p.userId === user.userId)
      if (!profile) { profile = { id: id(), userId: user.userId, ...values }; store.organizerProfiles.push(profile) }
      else Object.assign(profile, values)
      return profile
    })
    return Response.json({ data: profile })
  } catch (error) { return responseError(error) }
}

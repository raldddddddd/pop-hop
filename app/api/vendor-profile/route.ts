import { ApiError, requireUser, responseError, validImageReference, validUrl } from '@/lib/api'
import { changeStore, id, readStore } from '@/lib/local-store'

export async function GET(req: Request) {
  try {
    const user = await requireUser('VENDOR')
    const userId = new URL(req.url).searchParams.get('userId')
    if (userId !== user.userId) throw new ApiError('Forbidden', 403)
    return Response.json({ data: (await readStore()).vendorProfiles.find(p => p.userId === userId) || null })
  } catch (error) { return responseError(error) }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser('VENDOR')
    const body = await req.json()
    const productImages = body.productImages || []
    if (!Array.isArray(productImages) || productImages.length > 5) throw new ApiError('Add up to five product photos')
    const values = {
      shopName: String(body.shopName || '').trim().slice(0, 100),
      description: String(body.description || '').trim().slice(0, 3000),
      productType: String(body.productType || '').trim().slice(0, 300),
      address: String(body.address || '').trim().slice(0, 300),
      socialLinks: String(body.socialLinks || '').trim().slice(0, 1000),
      imageUrl: validImageReference(body.imageUrl, 'profile image'),
      shortIntro: String(body.shortIntro || '').trim().slice(0, 180),
      products: String(body.products || '').trim().slice(0, 1000),
      city: String(body.city || '').trim().slice(0, 100),
      contactName: String(body.contactName || '').trim().slice(0, 100),
      contactPhone: String(body.contactPhone || '').trim().slice(0, 30),
      instagram: validUrl(body.instagram, 'Instagram URL'),
      facebook: validUrl(body.facebook, 'Facebook URL'),
      website: validUrl(body.website, 'website URL'),
      boothImage: validImageReference(body.boothImage, 'booth image'),
      productImages: productImages.map((url: unknown) => validImageReference(url, 'product image')),
    }
    const profile = await changeStore(store => {
      let profile = store.vendorProfiles.find(p => p.userId === user.userId)
      if (!profile) { profile = { id: id(), userId: user.userId, ...values }; store.vendorProfiles.push(profile) }
      else Object.assign(profile, values)
      return profile
    })
    return Response.json({ data: profile })
  } catch (error) { return responseError(error) }
}

import { ApiError, requireUser, responseError } from '@/lib/api'
import { id } from '@/lib/local-store'
import { saveFile } from '@/lib/stored-file'

export async function POST(req: Request) {
  try {
    await requireUser()
    if (Number(req.headers.get('content-length') || 0) > 6 * 1024 * 1024) throw new ApiError('Image is too large', 413)
    const file = (await req.formData()).get('file')
    if (!(file instanceof File) || file.size < 1 || file.size > 5 * 1024 * 1024) throw new ApiError('Choose an image up to 5 MB')
    const bytes = Buffer.from(await file.arrayBuffer())
    const extension = bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ? 'png'
      : bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) ? 'jpg'
      : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' ? 'webp' : null
    if (!extension) throw new ApiError('Use a valid JPG, PNG, or WebP image')
    const name = `${id()}.${extension}`
    await saveFile(`media/${name}`, bytes)
    return Response.json({ url: `/api/media/${name}` })
  } catch (error) { return responseError(error) }
}

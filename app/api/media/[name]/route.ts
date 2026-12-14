import { ApiError, responseError } from '@/lib/api'
import { loadFile } from '@/lib/stored-file'

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  try {
    const { name } = await params
    if (!/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(name)) throw new ApiError('Image not found', 404)
    const bytes = await loadFile(`media/${name}`)
    const type = name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
    return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=3600' } })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Response('Image not found', { status: 404 })
    return responseError(error)
  }
}

import { getUserFromServer } from '@/lib/auth-server'

export async function GET() {
  const user = await getUserFromServer()
  return user ? Response.json({ user }) : new Response('Unauthorized', { status: 401 })
}

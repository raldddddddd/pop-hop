import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { directory, readStore } from '@/lib/local-store'

export function jwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET is required in production')
  const file = path.join(directory, 'jwt-secret')
  mkdirSync(directory, { recursive: true })
  try { return readFileSync(file, 'utf8') }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    const secret = randomBytes(32).toString('hex')
    writeFileSync(file, secret, { flag: 'wx', mode: 0o600 })
    return secret
  }
}

export async function getUserFromServer() {
  const cookieStore = await cookies()
  const token = cookieStore.get('token')?.value

  if (!token) return null

  try {
    const decoded = jwt.verify(token, jwtSecret()) as { userId: string }
    const user = (await readStore()).users.find(u => u.id === decoded.userId)
    return user ? { userId: user.id, role: user.role, name: user.name } : null
  } catch {
    return null
  }
}

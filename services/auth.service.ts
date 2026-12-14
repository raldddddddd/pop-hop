import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { ApiError, validText } from '@/lib/api'
import { jwtSecret } from '@/lib/auth-server'
import { changeStore, id, now, publicUser, readStore, Role } from '@/lib/local-store'

export async function registerUser(data: { email: unknown; password: unknown; name: unknown; role: unknown }) {
  const name = validText(data.name, 'Name', 100)
  const email = validText(data.email, 'Email', 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError('Invalid email')
  if (typeof data.password !== 'string' || data.password.length < 8 || data.password.length > 128) throw new ApiError('Password must be 8 to 128 characters')
  if (data.role !== 'VENDOR' && data.role !== 'ORGANIZER') throw new ApiError('Invalid role')
  const password = await bcrypt.hash(data.password, 12)
  const user = await changeStore(store => {
    if (store.users.some(u => u.email === email)) throw new ApiError('Email is already registered', 409)
    const user = { id: id(), name, email, password, role: data.role as Role, createdAt: now() }
    store.users.push(user)
    return user
  })
  return { user: publicUser(user), token: jwt.sign({ userId: user.id }, jwtSecret(), { expiresIn: '1d' }) }
}

export async function loginUser(data: { email: unknown; password: unknown }) {
  if (typeof data.email !== 'string' || typeof data.password !== 'string') throw new ApiError('Invalid email or password', 401)
  const store = await readStore()
  const email = data.email.toLowerCase().trim()
  const user = store.users.find(u => u.email === email)
  if (!user || !await bcrypt.compare(data.password, user.password)) throw new ApiError('Invalid email or password', 401)
  return { user: publicUser(user), token: jwt.sign({ userId: user.id }, jwtSecret(), { expiresIn: '1d' }) }
}

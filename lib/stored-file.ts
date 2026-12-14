import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { directory } from '@/lib/local-store'
import { prisma } from '@/lib/prisma'

export async function saveFile(key: string, bytes: Buffer) {
  if (process.env.DATABASE_URL) {
    await prisma.storedFile.upsert({ where: { key }, create: { key, data: bytes }, update: { data: bytes } })
    return
  }
  const target = path.join(directory, key)
  await mkdir(path.dirname(target), { recursive: true, mode: 0o700 })
  await writeFile(target, bytes, { mode: 0o600 })
}

export async function loadFile(key: string) {
  if (process.env.DATABASE_URL) {
    const file = await prisma.storedFile.findUnique({ where: { key } })
    if (!file) { const error = new Error('File not found') as NodeJS.ErrnoException; error.code = 'ENOENT'; throw error }
    return Buffer.from(file.data)
  }
  return readFile(path.join(directory, key))
}

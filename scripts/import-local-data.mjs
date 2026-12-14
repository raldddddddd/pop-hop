import { PrismaClient } from '@prisma/client'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required')
const source = process.env.POP_HOP_DATA_DIR || path.join(process.cwd(), '.local-data')
const prisma = new PrismaClient()
try {
  const data = JSON.parse(await readFile(path.join(source, 'state.json'), 'utf8'))
  if (await prisma.appState.findUnique({ where: { id: 1 } })) throw new Error('Database already has app data; import stopped')
  let files = 0
  for (const folder of ['media', 'documents', 'proofs']) {
    for (const name of await readdir(path.join(source, folder)).catch(error => error.code === 'ENOENT' ? [] : Promise.reject(error))) {
      await prisma.storedFile.upsert({ where: { key: `${folder}/${name}` }, create: { key: `${folder}/${name}`, data: await readFile(path.join(source, folder, name)) }, update: {} })
      files++
    }
  }
  await prisma.appState.create({ data: { id: 1, data } })
  console.log(`Imported app data and ${files} files`)
} finally { await prisma.$disconnect() }

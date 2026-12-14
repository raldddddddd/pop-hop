import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import os from 'node:os'
import path from 'node:path'

const server = createServer()
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
await new Promise(resolve => server.close(resolve))
const dataDir = await mkdtemp(path.join(os.tmpdir(), 'pop-hop-smoke-'))
const base = `http://127.0.0.1:${port}`
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '-p', String(port), '-H', '127.0.0.1'], {
  cwd: process.cwd(), env: { ...process.env, POP_HOP_DATA_DIR: dataDir, JWT_SECRET: 'smoke-test-only-secret' }, stdio: ['ignore', 'pipe', 'pipe'],
})
let output = ''
app.stdout.on('data', chunk => { output += chunk.toString() })
app.stderr.on('data', chunk => { output += chunk.toString() })

async function request(method, route, cookie, body, expected = 200) {
  const headers = cookie ? { Cookie: cookie } : {}
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json'
  const response = await fetch(base + route, { method, headers, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined })
  const text = await response.text()
  assert.equal(response.status, expected, `${method} ${route}: ${text}`)
  return { data: text && response.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : text, cookie: response.headers.get('set-cookie')?.split(';')[0] }
}

async function register(name, role) {
  const result = await request('POST', '/api/auth/register', null, { name, email: `${name.toLowerCase().replaceAll(' ', '')}@example.test`, password: 'testing-only-123', role })
  assert.equal(result.data.user.password, undefined)
  return { ...result.data.user, cookie: result.cookie }
}

try {
  let ready = false
  for (let attempt = 0; attempt < 100; attempt++) {
    if (app.exitCode !== null) throw new Error(`Development server exited: ${output}`)
    try { await fetch(base + '/api/events'); ready = true; break } catch { await new Promise(resolve => setTimeout(resolve, 300)) }
  }
  if (!ready) throw new Error(`Development server did not start: ${output}`)

  const organizer = await register('Organizer', 'ORGANIZER')
  const colleague = await register('Colleague', 'ORGANIZER')
  const vendor = await register('Vendor', 'VENDOR')
  const other = await register('Other', 'VENDOR')
  assert.equal((await request('POST', '/api/vendor-profile', vendor.cookie, { userId: other.id, shopName: 'Vendor Shop' })).data.data.userId, vendor.id)
  const photo = new FormData()
  photo.set('file', new File([Buffer.from('89504e470d0a1a0a', 'hex')], 'product.png', { type: 'image/png' }))
  const imageUrl = (await request('POST', '/api/media', vendor.cookie, photo)).data.url
  assert.equal((await request('GET', imageUrl, null)).data.length > 0, true)
  await request('POST', '/api/vendor-profile', vendor.cookie, { shopName: 'Vendor Shop', shortIntro: 'Vintage finds', products: 'Vintage denim', productType: 'Thrift', city: 'Angeles City', contactName: 'Vendor', contactPhone: '09123456789', imageUrl, productImages: [imageUrl], boothImage: imageUrl, instagram: 'https://instagram.com/vendor' })
  assert.equal((await request('GET', `/vendors/${vendor.id}`, null)).data.includes('09123456789'), false)
  await request('POST', '/api/vendor-profile', other.cookie, { shopName: 'Other Shop', products: 'Prepared food', productType: 'Food' })
  await request('POST', '/api/organizer-profile', organizer.cookie, { organizationName: 'Local Markets', city: 'Angeles City', contactEmail: 'markets@example.test', description: 'Market organizer' })
  assert((await request('GET', `/organizers/${organizer.id}`, null)).data.includes('Local Markets'))
  await request('GET', `/api/vendor-profile?userId=${vendor.id}`, other.cookie, null, 403)
  assert.equal((await request('GET', `/vendors/${vendor.id}`, null)).data.includes('Vendor Shop'), true)
  await request('POST', '/api/auth/register', null, { name: 'Bad', email: 'bad@example.test', password: 'testing-only-123', role: 'ADMIN' }, 400)
  await request('POST', '/api/events/create', vendor.cookie, { title: 'Wrong role' }, 403)
  const date = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  const fields = { title: 'Local market', date, boothLimit: 1, price: 100, durationDays: 1, address: 'Angeles City', applicationDeadline: date, boothWidth: 3, boothDepth: 3, inclusions: 'One table', eligibleCategories: ['Thrift'], paymentDetails: 'Pay the organizer directly' }
  const event = (await request('POST', '/api/events/create', organizer.cookie, { ...fields, floorPlanUrl: imageUrl })).data
  assert((await request('GET', `/dashboard/organizer/events/${event.id}/edit`, organizer.cookie)).data.includes('Edit Event'))
  const edited = (await request('PATCH', `/api/events/${event.id}`, organizer.cookie, { ...fields, floorPlanUrl: imageUrl, title: 'Edited market' })).data
  assert.equal(edited.title, 'Edited market')
  await request('POST', `/api/events/${event.id}/collaborators`, organizer.cookie, { email: colleague.email })
  await request('POST', `/api/events/${event.id}/collaborators`, colleague.cookie, { email: organizer.email }, 403)
  await request('PATCH', `/api/events/${event.id}/status`, colleague.cookie, { status: 'PUBLISHED' })
  assert((await request('GET', `/events/${event.id}`, null)).data.includes('One table'))
  assert.equal((await request('GET', '/api/events', null)).data[0].paymentDetails, undefined)
  await request('POST', '/api/applications/apply', vendor.cookie, { eventId: event.id, category: 'Food' }, 400)
  await request('POST', '/api/announcements/create', other.cookie, { eventId: event.id, title: 'Wrong', content: 'Wrong' }, 403)
  await request('POST', '/api/announcements/create', colleague.cookie, { eventId: event.id, title: 'Welcome', content: 'See you there' })
  await request('PATCH', `/api/events/${event.id}/status`, organizer.cookie, { status: 'INVALID' }, 400)
  const application = (await request('POST', '/api/applications/apply', vendor.cookie, { eventId: event.id, category: 'Thrift', userId: other.id })).data
  await request('POST', '/api/applications/apply', other.cookie, { eventId: event.id, category: 'Thrift' })
  assert.equal(application.userId, vendor.id)
  await request('POST', '/api/applications/apply', vendor.cookie, { eventId: event.id }, 409)
  await request('GET', `/api/applications/user/${vendor.id}`, other.cookie, null, 403)
  await request('PATCH', `/api/applications/${application.id}`, other.cookie, { status: 'APPROVED' }, 403)
  await request('PATCH', `/api/applications/${application.id}`, organizer.cookie, { status: 'APPROVED', decisionNote: 'Welcome to the market' })
  assert.equal((await request('GET', `/api/applications/user/${vendor.id}`, vendor.cookie)).data.data[0].decisionNote, 'Welcome to the market')
  await request('PATCH', `/api/applications/${application.id}/rate`, organizer.cookie, { rating: 5, feedback: 'Early' }, 400)
  assert.equal((await request('GET', `/api/applications/user/${other.id}`, other.cookie)).data.data[0].status, 'WAITLISTED')
  const listing = (await request('GET', `/api/applications/event/${event.id}`, organizer.cookie)).data.data[0]
  assert.equal(listing.user.password, undefined)
  assert.equal((await request('GET', `/api/applications/event/${event.id}?all=1`, organizer.cookie)).data.data.find(item => item.userId === vendor.id).user.vendorProfile.contactPhone, '09123456789')
  const booth = (await request('GET', `/api/booths/${event.id}`, organizer.cookie)).data[0]
  await request('GET', `/api/booths/${event.id}`, other.cookie, null, 403)
  await request('PATCH', '/api/booths/layout', organizer.cookie, { boothId: booth.id, x: 50, y: 50 })
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: booth.id, date }, 400)
  await request('POST', '/api/booths/assign', organizer.cookie, { boothId: booth.id, vendorId: vendor.id }, 400)
  const proof = new FormData()
  proof.set('applicationId', application.id)
  proof.set('file', new File([Buffer.from('89504e470d0a1a0a', 'hex')], 'proof.png', { type: 'image/png' }))
  await request('POST', '/api/payments/upload', other.cookie, proof, 403)
  await request('POST', '/api/payments/upload', vendor.cookie, proof)
  const image = await fetch(base + `/api/payments/proof/${application.id}`, { headers: { Cookie: vendor.cookie } })
  assert.equal(image.status, 200)
  assert.equal(image.headers.get('content-type'), 'image/png')
  await request('GET', `/api/payments/proof/${application.id}`, other.cookie, null, 403)
  await request('POST', '/api/payments/verify', vendor.cookie, { applicationId: application.id, status: 'VERIFIED' }, 403)
  await request('POST', '/api/payments/verify', organizer.cookie, { applicationId: application.id, status: 'VERIFIED' })
  assert.equal((await request('GET', `/api/applications/user/${vendor.id}`, vendor.cookie)).data.data[0].paymentAmount, 100)
  assert((await request('GET', `/payments/${application.id}`, vendor.cookie)).data.includes('Payment record'))
  await request('GET', `/payments/${application.id}`, other.cookie, null, 404)
  await request('POST', '/api/booths/assign', organizer.cookie, { boothId: booth.id, vendorId: vendor.id })
  assert.equal((await request('GET', `/api/booths/${event.id}`, vendor.cookie)).data[0].vendor.email, undefined)
  await request('DELETE', '/api/booths/assign', organizer.cookie, { boothId: booth.id })
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: booth.id, date })
  await request('DELETE', `/api/applications/${application.id}`, vendor.cookie)
  assert.equal((await request('POST', '/api/payments/refund', organizer.cookie, { applicationId: application.id, amount: 100 })).data.refundStatus, 'REFUNDED')
  const promoted = (await request('GET', `/api/applications/user/${other.id}`, other.cookie)).data.data[0]
  assert.equal(promoted.status, 'PENDING')
  const message = (await request('POST', '/api/messages', vendor.cookie, { eventId: event.id, senderId: other.id, receiverId: organizer.id, content: 'Hello' })).data.data
  assert.equal(message.senderId, vendor.id)
  await request('GET', `/api/messages/${event.id}/${vendor.id}?currentUserId=${organizer.id}`, other.cookie, null, 403)
  await request('PATCH', `/api/events/${event.id}/status`, organizer.cookie, { status: 'CANCELLED' })
  assert((await request('GET', `/api/announcements/${event.id}`, vendor.cookie)).data.some(item => item.title === 'Event cancelled'))
  await request('POST', '/api/applications/apply', other.cookie, { eventId: event.id }, 400)
  const freeEvent = (await request('POST', '/api/events/create', organizer.cookie, { ...fields, title: 'Free event', price: 0, boothLimit: 10, eligibleCategories: [] })).data
  await request('PATCH', `/api/events/${freeEvent.id}/status`, organizer.cookie, { status: 'PUBLISHED' })
  for (let index = 0; index < 6; index++) {
    const applicant = await register(`Applicant ${index}`, 'VENDOR')
    await request('POST', '/api/vendor-profile', applicant.cookie, { shopName: `Applicant ${index} Shop`, products: 'Handmade products' })
    await request('POST', '/api/applications/apply', applicant.cookie, { eventId: freeEvent.id })
  }
  assert.equal((await request('GET', `/api/applications/event/${freeEvent.id}?page=1`, organizer.cookie)).data.data.length, 5)
  assert.equal((await request('GET', `/api/applications/event/${freeEvent.id}?all=1`, organizer.cookie)).data.data.length, 6)
  const todayInManila = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const sameDay = (await request('POST', '/api/events/create', organizer.cookie, { ...fields, date: todayInManila, applicationDeadline: todayInManila, title: 'Today', price: 0 })).data
  await request('PATCH', `/api/events/${sameDay.id}/status`, organizer.cookie, { status: 'PUBLISHED' })
  assert((await request('GET', '/api/events', null)).data.some(item => item.id === sameDay.id))
  const documentEvent = (await request('POST', '/api/events/create', organizer.cookie, { ...fields, title: 'Food market', price: 0, eligibleCategories: ['Food'], requiredDocumentLabel: 'Food permit', restrictedProducts: 'No alcohol', cancellationPolicy: 'Contact organizer before withdrawing' })).data
  await request('PATCH', `/api/events/${documentEvent.id}/status`, organizer.cookie, { status: 'PUBLISHED' })
  const applicationForm = new FormData()
  applicationForm.set('eventId', documentEvent.id)
  applicationForm.set('plannedProducts', 'Prepared food')
  applicationForm.set('category', 'Food')
  applicationForm.set('setupNotes', 'Near water if possible')
  applicationForm.append('setupNeeds', 'Water')
  applicationForm.set('rulesAccepted', 'true')
  applicationForm.set('document', new File([Buffer.from('%PDF-1.4 test')], 'permit.pdf', { type: 'application/pdf' }))
  const documented = (await request('POST', '/api/applications/apply', other.cookie, applicationForm)).data
  assert.equal((await request('GET', `/api/applications/document/${documented.id}`, other.cookie)).data.includes('%PDF'), true)
  await request('GET', `/api/applications/document/${documented.id}`, vendor.cookie, null, 403)
  assert.equal((await request('GET', `/api/applications/event/${documentEvent.id}`, organizer.cookie)).data.data[0].plannedProducts, 'Prepared food')
  await request('PATCH', `/api/applications/${documented.id}`, organizer.cookie, { status: 'REJECTED', decisionNote: 'Document needs updating' })
  assert.equal((await request('GET', `/api/applications/user/${other.id}?all=1`, other.cookie)).data.data.find(item => item.id === documented.id).decisionNote, 'Document needs updating')
  const multi = (await request('POST', '/api/events/create', organizer.cookie, { ...fields, title: 'Two-day market', durationDays: 2, price: 0, eligibleCategories: [], floorPlanUrl: imageUrl })).data
  await request('PATCH', `/api/events/${multi.id}/status`, organizer.cookie, { status: 'PUBLISHED' })
  const secondDay = new Date(`${date}T00:00:00Z`)
  secondDay.setUTCDate(secondDay.getUTCDate() + 1)
  const day2 = secondDay.toISOString().slice(0, 10)
  const firstBooking = (await request('POST', '/api/applications/apply', vendor.cookie, { eventId: multi.id, dates: [date] })).data
  const secondBooking = (await request('POST', '/api/applications/apply', other.cookie, { eventId: multi.id, dates: [day2] })).data
  await request('PATCH', `/api/applications/${firstBooking.id}`, organizer.cookie, { status: 'APPROVED' })
  await request('PATCH', `/api/applications/${secondBooking.id}`, organizer.cookie, { status: 'APPROVED' })
  await request('PATCH', `/api/events/${multi.id}/status`, organizer.cookie, { status: 'CLOSED' })
  assert.equal((await request('GET', `/api/events/${multi.id}`, vendor.cookie)).data.floorPlanUrl, imageUrl)
  await request('GET', `/api/events/${multi.id}`, colleague.cookie, null, 403)
  const multiBooth = (await request('GET', `/api/booths/${multi.id}?date=${date}`, organizer.cookie)).data[0]
  await request('PATCH', '/api/booths/layout', vendor.cookie, { boothId: multiBooth.id, x: 25, y: 40 }, 403)
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: multiBooth.id, date }, 400)
  await request('PATCH', '/api/booths/layout', organizer.cookie, { boothId: multiBooth.id, x: 25, y: 40 })
  assert.equal((await request('GET', `/api/booths/${multi.id}?date=${date}`, vendor.cookie)).data[0].x, 25)
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: multiBooth.id, date })
  await request('POST', '/api/booths/select', other.cookie, { boothId: multiBooth.id, date: day2 })
  assert.equal((await request('GET', `/api/booths/${multi.id}?date=${day2}`, organizer.cookie)).data[0].vendorId, other.id)
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: multiBooth.id, date }, 409)
  await request('POST', '/api/booths/assign', organizer.cookie, { boothId: multiBooth.id, vendorId: other.id, date }, 400)
  await request('PATCH', '/api/booths/check-in', organizer.cookie, { boothId: multiBooth.id, date, checkedIn: true })
  assert((await request('GET', `/api/booths/${multi.id}?date=${date}`, organizer.cookie)).data[0].checkedInAt)
  const exported = await request('GET', `/api/events/${multi.id}/export`, organizer.cookie)
  assert(exported.data.includes('Checked in at'))
  assert(exported.data.includes(vendor.email))
  await request('GET', `/api/events/${multi.id}/export`, vendor.cookie, null, 403)
  const notifications = (await request('GET', '/api/notifications', vendor.cookie)).data
  assert(notifications.unreadCount > 0)
  await request('PATCH', '/api/notifications', vendor.cookie)
  assert.equal((await request('GET', '/api/notifications', vendor.cookie)).data.unreadCount, 0)
  console.log('Smoke test passed: core workflows, floor-plan selection, multi-day bookings, check-in, CSV, notifications, and refund records')
} finally {
  app.kill('SIGTERM')
  await rm(dataDir, { recursive: true, force: true })
}

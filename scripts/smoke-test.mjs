import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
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
  cwd: process.cwd(), env: { ...process.env, POP_HOP_DATA_DIR: dataDir, JWT_SECRET: 'smoke-test-only-secret', CRON_SECRET: 'smoke-cron-secret' }, stdio: ['ignore', 'pipe', 'pipe'],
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
  const fields = { title: 'Local market', date, boothLimit: 1, price: 100, durationDays: 1, address: 'Angeles City', applicationDeadline: date, inclusions: 'One table', eligibleCategories: ['Thrift'], paymentDetails: 'Pay the organizer directly' }
  const draft = (await request('POST', '/api/events/create', organizer.cookie, { title: 'Unfinished market' })).data
  assert.equal(draft.status, 'DRAFT')
  assert.equal(draft.date, '')
  assert.equal(draft.boothLimit, 0)
  assert((await request('GET', '/api/events/organizer', organizer.cookie)).data.some(event => event.id === draft.id))
  await request('PATCH', `/api/events/${draft.id}/status`, organizer.cookie, { status: 'PUBLISHED' }, 400)
  const completedDraft = (await request('PATCH', `/api/events/${draft.id}`, organizer.cookie, { title: draft.title, date, boothLimit: 2 })).data
  assert.equal(completedDraft.boothLimit, 2)
  assert.equal((await request('GET', `/api/booths/${draft.id}`, organizer.cookie)).data.length, 2)
  await request('PATCH', `/api/events/${draft.id}/status`, organizer.cookie, { status: 'PUBLISHED' })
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
  await request('PUT', '/api/booths/layout', vendor.cookie, { boothId: booth.id, type: 'Corner', price: 175, details: 'Electricity' }, 403)
  await request('PUT', '/api/booths/layout', organizer.cookie, { boothId: booth.id, type: 'Corner', price: 175.25, width: 3, depth: 2.5, details: 'Electricity' })
  assert.equal((await request('GET', `/api/booths/${event.id}`, organizer.cookie)).data[0].depth, 2.5)
  await request('PUT', '/api/booths/layout', organizer.cookie, { boothId: booth.id, type: 'Corner', price: 175.25, width: 3, depth: null, details: 'Electricity' }, 400)
  await request('POST', '/api/booths/categories', vendor.cookie, { eventId: event.id, name: 'Standard', width: 2, depth: 2 }, 403)
  const category = (await request('POST', '/api/booths/categories', organizer.cookie, { eventId: event.id, name: 'Standard', width: 2, depth: 2 })).data
  await request('POST', '/api/booths/categories', organizer.cookie, { eventId: event.id, name: 'standard', width: 3, depth: 3 }, 400)
  await request('PATCH', '/api/booths/categories', organizer.cookie, { eventId: event.id, categoryId: category.id, from: 2, to: 1 }, 400)
  await request('PATCH', '/api/booths/categories', organizer.cookie, { eventId: event.id, categoryId: category.id, from: 1, to: 1 })
  assert.equal((await request('GET', `/api/booths/${event.id}`, organizer.cookie)).data[0].width, 2)
  await request('PUT', '/api/booths/categories', organizer.cookie, { eventId: event.id, categoryId: category.id, name: 'Standard', width: 3, depth: 2.5 })
  assert.equal((await request('GET', `/api/booths/${event.id}`, organizer.cookie)).data[0].width, 3)
  const categoryPage = (await request('GET', `/events/${event.id}`, null)).data
  assert(categoryPage.includes('Booth categories') && categoryPage.includes('base size'))
  await request('PUT', '/api/booths/layout', organizer.cookie, { boothId: booth.id, categoryId: category.id, type: '', price: 175.25, width: 4, depth: 3, details: 'Electricity' })
  assert.equal((await request('GET', `/api/booths/${event.id}`, organizer.cookie)).data[0].width, 4)
  await request('PUT', '/api/booths/layout', organizer.cookie, { boothId: booth.id, categoryId: category.id, type: '', price: 175.25, width: null, depth: null, details: 'Electricity' })
  assert.equal((await request('GET', `/api/booths/${event.id}`, organizer.cookie)).data[0].width, 3)
  const copied = (await request('POST', '/api/events/create', organizer.cookie, { ...fields, copyFrom: event.id, title: 'Next market', floorPlanUrl: imageUrl })).data
  assert.equal((await request('GET', `/api/booths/${copied.id}`, organizer.cookie)).data[0].price, 175.25)
  assert.equal((await request('GET', `/api/booths/${copied.id}`, organizer.cookie)).data[0].width, 3)
  assert.notEqual((await request('GET', `/api/booths/${copied.id}`, organizer.cookie)).data[0].categoryId, category.id)
  assert.equal((await request('GET', `/api/booths/${copied.id}`, organizer.cookie)).data[0].type, 'Standard')
  assert.equal((await request('GET', `/api/booths/${copied.id}`, organizer.cookie)).data[0].x, 50)
  assert((await request('GET', `/api/events/${event.id}/export`, organizer.cookie)).data.includes('Standard'))
  await request('DELETE', '/api/booths/categories', organizer.cookie, { eventId: event.id, categoryId: category.id })
  assert.equal((await request('GET', `/api/booths/${event.id}`, organizer.cookie)).data[0].width, 3)
  assert.equal((await request('GET', '/api/events/organizer', organizer.cookie)).data.find(item => item.id === copied.id)._count.applications, 0)
  const proof = new FormData()
  proof.set('applicationId', application.id)
  proof.set('file', new File([Buffer.from('89504e470d0a1a0a', 'hex')], 'proof.png', { type: 'image/png' }))
  await request('POST', '/api/payments/upload', other.cookie, proof, 403)
  await request('POST', '/api/payments/upload', vendor.cookie, proof, 400)
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: booth.id, date })
  await request('POST', '/api/booths/assign', organizer.cookie, { boothId: booth.id, vendorId: vendor.id }, 400)
  await request('PUT', '/api/booths/layout', organizer.cookie, { boothId: booth.id, type: 'Corner', price: 200, details: 'Electricity' }, 400)
  assert.equal((await request('GET', `/api/applications/user/${vendor.id}`, vendor.cookie)).data.data[0].balanceDue, 175.25)
  await request('POST', '/api/payments/upload', vendor.cookie, proof)
  const image = await fetch(base + `/api/payments/proof/${application.id}`, { headers: { Cookie: vendor.cookie } })
  assert.equal(image.status, 200)
  assert.equal(image.headers.get('content-type'), 'image/png')
  await request('GET', `/api/payments/proof/${application.id}`, other.cookie, null, 403)
  await request('POST', '/api/payments/verify', vendor.cookie, { applicationId: application.id, status: 'VERIFIED' }, 403)
  await request('POST', '/api/payments/verify', organizer.cookie, { applicationId: application.id, status: 'VERIFIED' })
  assert.equal((await request('GET', `/api/applications/user/${vendor.id}`, vendor.cookie)).data.data[0].paymentAmount, 175.25)
  assert((await request('GET', `/payments/${application.id}`, vendor.cookie)).data.includes('Payment record'))
  await request('GET', `/payments/${application.id}`, other.cookie, null, 404)
  assert.equal((await request('GET', `/api/booths/${event.id}`, vendor.cookie)).data[0].vendor.email, undefined)
  await request('DELETE', '/api/booths/assign', organizer.cookie, { boothId: booth.id })
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: booth.id, date })
  await request('DELETE', `/api/applications/${application.id}`, vendor.cookie)
  assert.equal((await request('POST', '/api/payments/refund', organizer.cookie, { applicationId: application.id, amount: 175.25 })).data.refundStatus, 'REFUNDED')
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
  const dateChangeEvent = (await request('POST', '/api/events/create', organizer.cookie, { ...fields, title: 'Flexible days', durationDays: 2, price: 0, boothLimit: 1, eligibleCategories: [], floorPlanUrl: imageUrl })).data
  await request('PATCH', `/api/events/${dateChangeEvent.id}/status`, organizer.cookie, { status: 'PUBLISHED' })
  const changing = (await request('POST', '/api/applications/apply', vendor.cookie, { eventId: dateChangeEvent.id, dates: [date] })).data
  const occupying = (await request('POST', '/api/applications/apply', other.cookie, { eventId: dateChangeEvent.id, dates: [day2] })).data
  await request('PATCH', `/api/applications/${changing.id}`, organizer.cookie, { status: 'APPROVED' })
  await request('PATCH', `/api/applications/${occupying.id}`, organizer.cookie, { status: 'APPROVED' })
  const changingBooth = (await request('GET', `/api/booths/${dateChangeEvent.id}`, organizer.cookie)).data[0]
  await request('PATCH', '/api/booths/layout', organizer.cookie, { boothId: changingBooth.id, x: 30, y: 40 })
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: changingBooth.id, date })
  await request('POST', '/api/booths/select', other.cookie, { boothId: changingBooth.id, date: day2 })
  await request('POST', `/api/applications/${changing.id}/dates`, vendor.cookie, { dates: [day2] })
  await request('PATCH', `/api/applications/${changing.id}/dates`, vendor.cookie, { approved: true }, 403)
  await request('PATCH', `/api/applications/${changing.id}/dates`, organizer.cookie, { approved: true }, 400)
  await request('PATCH', `/api/applications/${changing.id}/dates`, organizer.cookie, { approved: false })
  await request('DELETE', `/api/applications/${occupying.id}`, other.cookie)
  await request('POST', `/api/applications/${changing.id}/dates`, vendor.cookie, { dates: [day2] })
  await request('PATCH', `/api/applications/${changing.id}/dates`, organizer.cookie, { approved: true })
  assert.equal((await request('GET', `/api/booths/${dateChangeEvent.id}?date=${date}`, organizer.cookie)).data[0].vendorId, null)
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: changingBooth.id, date: day2 })
  const paidChangeEvent = (await request('POST', '/api/events/create', organizer.cookie, { ...fields, title: 'Paid date changes', durationDays: 2, price: 100, eligibleCategories: [], floorPlanUrl: imageUrl })).data
  await request('PATCH', `/api/events/${paidChangeEvent.id}/status`, organizer.cookie, { status: 'PUBLISHED' })
  const paidChange = (await request('POST', '/api/applications/apply', vendor.cookie, { eventId: paidChangeEvent.id, dates: [date] })).data
  await request('PATCH', `/api/applications/${paidChange.id}`, organizer.cookie, { status: 'APPROVED' })
  const paidChangeBooth = (await request('GET', `/api/booths/${paidChangeEvent.id}`, organizer.cookie)).data[0]
  await request('PATCH', '/api/booths/layout', organizer.cookie, { boothId: paidChangeBooth.id, x: 50, y: 50 })
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: paidChangeBooth.id, date })
  const changeProof = new FormData()
  changeProof.set('applicationId', paidChange.id)
  changeProof.set('file', new File([Buffer.from('89504e470d0a1a0a', 'hex')], 'proof.png', { type: 'image/png' }))
  await request('POST', '/api/payments/upload', vendor.cookie, changeProof)
  await request('POST', '/api/payments/verify', organizer.cookie, { applicationId: paidChange.id, status: 'VERIFIED' })
  await request('POST', `/api/applications/${paidChange.id}/dates`, vendor.cookie, { dates: [date, day2] })
  await request('PATCH', `/api/applications/${paidChange.id}/dates`, organizer.cookie, { approved: true })
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: paidChangeBooth.id, date: day2 })
  assert.equal((await request('GET', `/api/applications/user/${vendor.id}?all=1`, vendor.cookie)).data.data.find(item => item.id === paidChange.id).balanceDue, 100)
  await request('PATCH', '/api/booths/check-in', organizer.cookie, { boothId: paidChangeBooth.id, date: day2, checkedIn: true }, 400)
  await request('POST', '/api/payments/upload', vendor.cookie, changeProof)
  await request('POST', '/api/payments/verify', organizer.cookie, { applicationId: paidChange.id, status: 'VERIFIED' })
  assert.equal((await request('GET', `/api/applications/user/${vendor.id}?all=1`, vendor.cookie)).data.data.find(item => item.id === paidChange.id).paymentAmount, 200)
  assert.equal((await request('GET', `/payments/${paidChange.id}`, vendor.cookie)).data.includes('Verified payments'), true)
  assert.equal((await fetch(base + `/api/payments/proof/${paidChange.id}?payment=0`, { headers: { Cookie: vendor.cookie } })).status, 200)
  assert.equal((await fetch(base + `/api/payments/proof/${paidChange.id}?payment=1`, { headers: { Cookie: vendor.cookie } })).status, 200)
  await request('POST', `/api/applications/${paidChange.id}/dates`, vendor.cookie, { dates: [date] })
  await request('PATCH', `/api/applications/${paidChange.id}/dates`, organizer.cookie, { approved: true })
  assert.equal((await request('GET', `/api/applications/user/${vendor.id}?all=1`, vendor.cookie)).data.data.find(item => item.id === paidChange.id).refundStatus, 'PENDING')
  await request('POST', '/api/payments/refund', organizer.cookie, { applicationId: paidChange.id, amount: 100 })
  await request('POST', `/api/applications/${paidChange.id}/dates`, vendor.cookie, { dates: [date, day2] })
  await request('PATCH', `/api/applications/${paidChange.id}/dates`, organizer.cookie, { approved: true })
  await request('POST', '/api/booths/select', vendor.cookie, { boothId: paidChangeBooth.id, date: day2 })
  assert.equal((await request('GET', `/api/applications/user/${vendor.id}?all=1`, vendor.cookie)).data.data.find(item => item.id === paidChange.id).balanceDue, 100)
  const dueSoon = new Date(Date.parse(`${todayInManila}T00:00:00Z`) + 2 * 86400000).toISOString().slice(0, 10)
  const deadlineEvent = (await request('POST', '/api/events/create', organizer.cookie, { ...fields, title: 'Deadline market', price: 50, boothLimit: 1, eligibleCategories: [], paymentDeadline: dueSoon })).data
  await request('PATCH', `/api/events/${deadlineEvent.id}/status`, organizer.cookie, { status: 'PUBLISHED' })
  const overdue = (await request('POST', '/api/applications/apply', vendor.cookie, { eventId: deadlineEvent.id })).data
  await request('POST', '/api/applications/apply', other.cookie, { eventId: deadlineEvent.id })
  await request('PATCH', `/api/applications/${overdue.id}`, organizer.cookie, { status: 'APPROVED' })
  assert.equal((await fetch(base + '/api/jobs/payment-deadlines')).status, 401)
  const runDeadlines = async () => {
    const response = await fetch(base + '/api/jobs/payment-deadlines', { headers: { Authorization: 'Bearer smoke-cron-secret' } })
    assert.equal(response.status, 200)
    return response.json()
  }
  assert.equal((await runDeadlines()).reminded, 1)
  assert.equal((await runDeadlines()).reminded, 0)
  const statePath = path.join(dataDir, 'state.json')
  const state = JSON.parse(await readFile(statePath, 'utf8'))
  state.events.find(item => item.id === deadlineEvent.id).paymentDeadline = new Date(Date.parse(`${todayInManila}T00:00:00Z`) - 86400000).toISOString().slice(0, 10)
  state.applications.find(item => item.id === overdue.id).paymentDueDate = state.events.find(item => item.id === deadlineEvent.id).paymentDeadline
  await writeFile(statePath, JSON.stringify(state))
  assert.equal((await runDeadlines()).expired, 1)
  assert.equal((await request('GET', `/api/applications/user/${vendor.id}?all=1`, vendor.cookie)).data.data.find(item => item.id === overdue.id).status, 'REJECTED')
  assert.equal((await request('GET', `/api/applications/user/${other.id}?all=1`, other.cookie)).data.data.find(item => item.eventId === deadlineEvent.id).status, 'PENDING')
  const promotedDeadline = (await request('GET', `/api/applications/user/${other.id}?all=1`, other.cookie)).data.data.find(item => item.eventId === deadlineEvent.id)
  await request('PATCH', `/api/applications/${promotedDeadline.id}`, organizer.cookie, { status: 'APPROVED' })
  assert.equal((await request('GET', `/api/applications/user/${other.id}?all=1`, other.cookie)).data.data.find(item => item.id === promotedDeadline.id).paymentDueDate, dueSoon)
  const exported = await request('GET', `/api/events/${multi.id}/export`, organizer.cookie)
  assert(exported.data.includes('Checked in at'))
  assert(exported.data.includes(vendor.email))
  await request('GET', `/api/events/${multi.id}/export`, vendor.cookie, null, 403)
  const notifications = (await request('GET', '/api/notifications', vendor.cookie)).data
  assert(notifications.unreadCount > 0)
  await request('PATCH', '/api/notifications', vendor.cookie)
  assert.equal((await request('GET', '/api/notifications', vendor.cookie)).data.unreadCount, 0)
  console.log('Smoke test passed: booth pricing, payment deadlines, event duplication, date changes, and core workflows')
} finally {
  app.kill('SIGTERM')
  await rm(dataDir, { recursive: true, force: true })
}

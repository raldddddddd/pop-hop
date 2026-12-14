import { requireEvent, requireUser, responseError } from '@/lib/api'
import { readStore } from '@/lib/local-store'
import { eventDays } from '@/lib/event-time'

const csv = (value: unknown) => {
  const text = String(value ?? '')
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
}

export async function GET(_req: Request, { params }: { params: Promise<{ eventId: string }> }) {
  try {
    const user = await requireUser('ORGANIZER')
    const { eventId } = await params
    const store = await readStore()
    const event = requireEvent(store, eventId, user)
    const rows = [['Date', 'Booth', 'Vendor', 'Email', 'Application', 'Payment', 'Amount PHP', 'Payment reference', 'Checked in at']]
    for (const date of eventDays(event)) for (const booth of store.booths.filter(b => b.eventId === eventId)) {
      const booking = store.bookings.find(b => b.boothId === booth.id && b.date === date)
      const vendor = store.users.find(u => u.id === booking?.userId)
      const application = store.applications.find(a => a.eventId === eventId && a.userId === booking?.userId)
      rows.push([date, String(booth.number), vendor?.name || '', vendor?.email || '', application?.status || '', application?.paymentStatus || '', String(application?.paymentAmount ?? ''), application?.paymentReference || '', booking?.checkedInAt || ''])
    }
    return new Response('\uFEFF' + rows.map(row => row.map(csv).join(',')).join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="pop-hop-${eventId}.csv"`, 'Cache-Control': 'private, no-store' } })
  } catch (error) { return responseError(error) }
}

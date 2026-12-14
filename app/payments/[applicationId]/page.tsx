import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import PrintButton from '@/components/PrintButton'
import { getUserFromServer } from '@/lib/auth-server'
import { amountDue, balanceDue, manages, readStore } from '@/lib/local-store'

export default async function PaymentRecordPage({ params }: { params: Promise<{ applicationId: string }> }) {
  const { applicationId } = await params
  const user = await getUserFromServer()
  if (!user) redirect(`/login?next=${encodeURIComponent(`/payments/${applicationId}`)}`)
  const store = await readStore()
  const application = store.applications.find(a => a.id === applicationId)
  const event = store.events.find(e => e.id === application?.eventId)
  if (!application || !event || (application.userId !== user.userId && !manages(event, user))) notFound()
  const vendor = store.users.find(u => u.id === application.userId)
  const organizer = store.organizerProfiles.find(p => p.userId === event.organizerId)
  const rows: [string, string | false | undefined][] = [
    ['Event', event.title], ['Organizer', organizer?.organizationName || store.users.find(u => u.id === event.organizerId)?.name],
    ['Vendor', vendor?.name], ['Application ID', application.id], ['Current booth fees', `₱${amountDue(store, application).toLocaleString('en-PH')}`],
    ['Balance due', `₱${balanceDue(store, application).toLocaleString('en-PH')}`],
    ['Payment status', application.paymentStatus], ['Payment reference', application.paymentReference],
    ['Proof submitted', application.paymentSubmittedAt && new Date(application.paymentSubmittedAt).toLocaleString('en-PH')],
    ['Verified amount', application.paymentVerifiedAt && `₱${(application.paymentAmount || 0).toLocaleString('en-PH')}`],
    ['Verified at', application.paymentVerifiedAt && new Date(application.paymentVerifiedAt).toLocaleString('en-PH')],
    ['Refund status', application.refundStatus],
    ['Refund amount', application.refundStatus === 'REFUNDED' && `₱${(application.refundAmount || 0).toLocaleString('en-PH')}`],
    ['Refund recorded at', application.refundAt && new Date(application.refundAt).toLocaleString('en-PH')],
  ].filter((row): row is [string, string] => typeof row[1] === 'string' && row[1].length > 0)
  return <div className="mx-auto max-w-2xl px-4 py-8">
    <div className="mb-6 flex items-center justify-between gap-3 print:hidden"><Link href={user.role === 'VENDOR' ? '/dashboard/vendor' : `/dashboard/organizer/applications/${event.id}`} className="underline">← Back</Link><PrintButton /></div>
    <h1 className="text-2xl font-bold">Payment record</h1>
    <p className="mt-2 text-sm text-[var(--text-muted)]">Booth payments are made directly to the organizer. Verification and refunds shown here are recorded by the organizer.</p>
    <dl className="mt-6 divide-y border-y">{rows.map(([label, value]) => <div key={label} className="grid grid-cols-2 gap-4 py-3 text-sm"><dt className="font-semibold">{label}</dt><dd className="break-words">{value}</dd></div>)}</dl>
    {!!application.paymentHistory?.length && <section className="mt-6"><h2 className="text-lg font-bold">Verified payments</h2><ul className="mt-2 space-y-2">{application.paymentHistory.map((payment, index) => <li key={index} className="border-b py-2 text-sm">₱{payment.amount.toLocaleString('en-PH')} · {new Date(payment.verifiedAt).toLocaleString('en-PH')}{payment.reference && ` · ${payment.reference}`} <a className="underline print:hidden" href={`/api/payments/proof/${application.id}?payment=${index}`} target="_blank" rel="noopener noreferrer">Proof</a></li>)}</ul></section>}
    {application.paymentProof && <a href={application.paymentProof} target="_blank" rel="noopener noreferrer" className="mt-5 inline-block underline print:hidden">View submitted proof</a>}
  </div>
}

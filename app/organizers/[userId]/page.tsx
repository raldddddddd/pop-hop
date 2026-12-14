import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isEventCurrent } from '@/lib/event-time'
import { readStore } from '@/lib/local-store'

export default async function OrganizerPublicPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params
  const store = await readStore()
  const user = store.users.find(item => item.id === userId && item.role === 'ORGANIZER')
  if (!user) notFound()
  const profile = store.organizerProfiles.find(item => item.userId === userId)
  const events = store.events.filter(event => event.organizerId === userId && event.status === 'PUBLISHED' && isEventCurrent(event))
  return <main className="mx-auto w-full max-w-3xl px-4 py-8">
    {profile?.logoUrl && <img src={profile.logoUrl} alt={`${profile.organizationName} logo`} className="h-24 w-24 rounded-xl object-cover" />}
    <h1 className="mt-3 text-3xl font-bold">{profile?.organizationName || user.name}</h1>
    {profile?.city && <p>{profile.city}</p>}{profile?.description && <p className="mt-4 whitespace-pre-wrap">{profile.description}</p>}
    <div className="mt-4 flex flex-wrap gap-4">{profile?.contactEmail && <a href={`mailto:${profile.contactEmail}`} className="underline">Email</a>}{profile?.contactPhone && <a href={`tel:${profile.contactPhone}`} className="underline">Call</a>}{(['instagram', 'facebook', 'website'] as const).map(key => profile?.[key] && <a key={key} href={profile[key]} className="underline" target="_blank" rel="noopener noreferrer">{key === 'website' ? 'Website' : key === 'instagram' ? 'Instagram' : 'Facebook'}</a>)}</div>
    <h2 className="mb-3 mt-8 text-xl font-bold">Upcoming events</h2>
    {events.length ? <div className="space-y-3">{events.map(event => <Link key={event.id} href={`/events/${event.id}`} className="ph-card block p-4"><strong>{event.title}</strong><span className="ml-3 text-sm">{new Date(event.date).toLocaleDateString('en-PH')}</span></Link>)}</div> : <p>No upcoming events.</p>}
  </main>
}

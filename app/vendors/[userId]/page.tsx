import { notFound } from 'next/navigation'
import { readStore } from '@/lib/local-store'

export default async function VendorPublicPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params
  const store = await readStore()
  const vendor = store.users.find(u => u.id === userId && u.role === 'VENDOR')
  if (!vendor) notFound()
  const profile = store.vendorProfiles.find(p => p.userId === userId)
  const ratings = store.applications.filter(a => a.userId === userId && a.organizerRating !== null && a.status === 'APPROVED').map(a => ({ rating: a.organizerRating!, feedback: a.organizerFeedback, event: store.events.find(e => e.id === a.eventId) })).filter(r => r.event)
  const average = ratings.length ? (ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length).toFixed(1) : null

  return <main style={{ maxWidth: 720, margin: '0 auto', padding: '32px 16px', color: 'var(--foreground)' }}>
    {profile?.imageUrl && <img src={profile.imageUrl} alt={`${profile.shopName} logo`} style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 16 }} />}
    <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 800 }}>{profile?.shopName || vendor.name}</h1>
    {profile?.shortIntro && <p style={{ fontSize: '1.1rem' }}>{profile.shortIntro}</p>}
    {profile?.city && <p>{profile.city}</p>}
    {profile?.productType && <p>Categories: {profile.productType}</p>}
    {profile?.products && <p><strong>Products:</strong> {profile.products}</p>}
    {profile?.description && <p style={{ whiteSpace: 'pre-wrap' }}>{profile.description}</p>}
    {!!profile?.productImages?.length && <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">{profile.productImages.map(url => <img key={url} src={url} alt={`${profile.shopName} product`} className="aspect-square w-full rounded-lg object-cover" />)}</div>}
    {profile?.boothImage && <div className="mt-5"><h2 className="text-lg font-bold">Previous booth setup</h2><img src={profile.boothImage} alt={`${profile.shopName} booth setup`} className="max-h-72 w-full rounded-lg object-cover" /></div>}
    <div className="mt-5 flex flex-wrap gap-4">{(['instagram', 'facebook', 'website'] as const).map(key => profile?.[key] && <a key={key} href={profile[key]} target="_blank" rel="noopener noreferrer" className="underline">{key === 'website' ? 'Website' : key === 'instagram' ? 'Instagram' : 'Facebook'}</a>)}</div>
    {profile?.socialLinks && !profile.instagram && !profile.facebook && !profile.website && <p style={{ whiteSpace: 'pre-wrap' }}>{profile.socialLinks}</p>}
    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700, marginTop: 32 }}>Organizer ratings</h2>
    {average ? <p>{average} / 5 from {ratings.length} event{ratings.length === 1 ? '' : 's'}</p> : <p>No ratings yet.</p>}
    {ratings.map((item, index) => <article key={index} className="ph-card" style={{ padding: 16, background: 'var(--surface)', marginTop: 12 }}>
      <p style={{ margin: 0, fontWeight: 700 }}>{item.rating} / 5 · {item.event?.title}</p>
      {item.feedback && <p style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>{item.feedback}</p>}
    </article>)}
  </main>
}

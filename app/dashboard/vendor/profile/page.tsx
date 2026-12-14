'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { getClientUser } from '@/lib/auth'
import { uploadImage } from '@/lib/upload-image'
import type { VendorProfile } from '@/lib/local-store'

const categories = ['Thrift', 'Food', 'Handmade', 'Accessories', 'Plants', 'Art', 'Vintage', 'Other']
const emptyProfile = { shopName: '', shortIntro: '', description: '', products: '', productType: '', city: '', address: '', contactName: '', contactPhone: '', imageUrl: '', boothImage: '', productImages: [] as string[], instagram: '', facebook: '', website: '', socialLinks: '' }
type TextField = Exclude<keyof typeof emptyProfile, 'productImages'>
const fields: { key: TextField; label: string; hint?: string; multiline?: boolean; type?: string }[] = [
  { key: 'shopName', label: 'Shop name' },
  { key: 'shortIntro', label: 'Short introduction', hint: 'One sentence about your shop' },
  { key: 'description', label: 'About your business', multiline: true },
  { key: 'products', label: 'Products you sell', hint: 'For example: vintage denim, earrings, and tote bags', multiline: true },
  { key: 'city', label: 'City or area', hint: 'Shown publicly; do not enter a home address' },
  { key: 'contactName', label: 'Contact person' },
  { key: 'contactPhone', label: 'Mobile number', type: 'tel' },
  { key: 'instagram', label: 'Instagram URL', type: 'url' },
  { key: 'facebook', label: 'Facebook URL', type: 'url' },
  { key: 'website', label: 'Website URL', type: 'url' },
]

export default function VendorProfilePage() {
  const router = useRouter()
  const [userId, setUserId] = useState('')
  const [form, setForm] = useState(emptyProfile)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [returnTo, setReturnTo] = useState('')

  useEffect(() => {
    getClientUser().then(async user => {
      const next = new URLSearchParams(window.location.search).get('next')
      if (next?.startsWith('/events/')) setReturnTo(next)
      if (!user || user.role !== 'VENDOR') { router.push('/login'); return }
      setUserId(user.userId)
      const res = await fetch(`/api/vendor-profile?userId=${user.userId}`)
      if (!res.ok) throw new Error(await res.text())
      const profile = (await res.json()).data as VendorProfile | null
      if (profile) setForm({ ...emptyProfile, ...profile, productImages: profile.productImages || [] })
    }).catch(err => setLoadError(err.message)).finally(() => setLoading(false))
  }, [router])

  const update = (key: TextField, value: string) => { setMessage(''); setForm(previous => ({ ...previous, [key]: value })) }

  async function addImages(files: FileList | null, kind: 'imageUrl' | 'boothImage' | 'productImages') {
    if (!files?.length) return
    if (kind === 'productImages' && form.productImages.length + files.length > 5) { setError('Add up to five product photos'); return }
    setUploading(true)
    setError('')
    setMessage('')
    try {
      const urls = await Promise.all(Array.from(files).map(uploadImage))
      setForm(previous => kind === 'productImages' ? { ...previous, productImages: [...previous.productImages, ...urls] } : { ...previous, [kind]: urls[0] })
    } catch (err) { setError((err as Error).message) }
    finally { setUploading(false) }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const res = await fetch('/api/vendor-profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      if (!res.ok) throw new Error(await res.text())
      setMessage('Profile saved')
    } catch (err) { setError((err as Error).message) }
    finally { setSaving(false) }
  }

  if (loading) return <p className="mx-auto max-w-3xl p-6">Loading profile...</p>
  return <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-10">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Vendor profile</h1><p className="text-sm text-[var(--text-muted)]">Show organizers what you sell and how to reach you.</p></div>
      <div className="flex gap-2">{userId && <Link href={`/vendors/${userId}`} className="ph-btn ph-btn-ghost">Preview public profile</Link>}<Link href="/dashboard/vendor" className="ph-btn ph-btn-ghost">Back</Link></div>
    </div>
    <form onSubmit={save} className="ph-card space-y-6 p-4 sm:p-6">
      {loadError && <div role="alert" className="ph-form-feedback ph-form-feedback-error"><AlertCircle size={24} className="shrink-0" aria-hidden="true" />Could not load your profile: {loadError}</div>}
      <fieldset disabled={saving || uploading || Boolean(loadError)} className="space-y-6">
      {fields.slice(0, 4).map(field => <div key={field.key}><label htmlFor={field.key} className="ph-label">{field.label}</label>{field.multiline ? <textarea id={field.key} className="ph-input" rows={3} value={form[field.key]} onChange={e => update(field.key, e.target.value)} placeholder={field.hint} /> : <input id={field.key} className="ph-input" required={field.key === 'shopName'} value={form[field.key]} onChange={e => update(field.key, e.target.value)} placeholder={field.hint} />}</div>)}
      <div><label className="ph-label">Product categories</label><div className="mt-2 flex flex-wrap gap-2">{categories.map(category => {
        const selected = form.productType.split(',').map(item => item.trim()).includes(category)
        return <button key={category} type="button" aria-pressed={selected} className={`rounded-lg border px-3 py-2 text-sm font-semibold ${selected ? 'border-[var(--ph-ink)] bg-[var(--category-selected)] text-[var(--ph-ink)]' : 'border-[var(--border-color-soft)] bg-[var(--surface-alt)]'}`} onClick={() => { setMessage(''); setForm(previous => ({ ...previous, productType: selected ? previous.productType.split(',').map(item => item.trim()).filter(item => item !== category).join(', ') : [...previous.productType.split(',').map(item => item.trim()).filter(Boolean), category].join(', ') })) }}>{category}</button>
      })}</div></div>
      {fields.slice(4, 7).map(field => <div key={field.key}><label htmlFor={field.key} className="ph-label">{field.label}</label><input id={field.key} type={field.type || 'text'} className="ph-input" value={form[field.key]} onChange={e => update(field.key, e.target.value)} placeholder={field.hint} /></div>)}
      <p className="text-xs text-[var(--text-muted)]">Contact details are shared only with organizers of events you apply to.</p>
      <div><label htmlFor="logo" className="ph-label">Shop logo or photo</label><input id="logo" type="file" accept="image/png,image/jpeg,image/webp" className="ph-input" onChange={e => addImages(e.target.files, 'imageUrl')} />{form.imageUrl && <img src={form.imageUrl} alt="Shop logo preview" className="mt-2 h-24 w-24 rounded-lg object-cover" />}</div>
      <div><label htmlFor="productPhotos" className="ph-label">Product photos (up to five)</label><input id="productPhotos" type="file" multiple accept="image/png,image/jpeg,image/webp" className="ph-input" onChange={e => { addImages(e.target.files, 'productImages'); e.target.value = '' }} /><div className="mt-2 flex flex-wrap gap-2">{form.productImages.map(url => <div key={url} className="relative"><img src={url} alt="Product preview" className="h-24 w-24 rounded-lg object-cover" /><button type="button" onClick={() => { setMessage(''); setForm(previous => ({ ...previous, productImages: previous.productImages.filter(item => item !== url) })) }} className="absolute right-0 top-0 rounded px-1 text-xs" aria-label="Remove product photo">Remove</button></div>)}</div></div>
      <div><label htmlFor="boothPhoto" className="ph-label">Previous booth photo (optional)</label><input id="boothPhoto" type="file" accept="image/png,image/jpeg,image/webp" className="ph-input" onChange={e => addImages(e.target.files, 'boothImage')} />{form.boothImage && <div className="mt-2"><img src={form.boothImage} alt="Booth preview" className="h-32 max-w-full rounded-lg object-cover" /><button type="button" onClick={() => update('boothImage', '')} className="ml-3 text-sm underline">Remove</button></div>}</div>
      {fields.slice(7).map(field => <div key={field.key}><label htmlFor={field.key} className="ph-label">{field.label}</label><input id={field.key} type={field.type || 'text'} className="ph-input" value={form[field.key]} onChange={e => update(field.key, e.target.value)} /></div>)}
      </fieldset>
      <button type="submit" disabled={saving || uploading || Boolean(loadError)} className="ph-btn ph-btn-primary w-full justify-center">{saving ? 'Saving…' : uploading ? 'Uploading photos…' : 'Save profile'}</button>
      {(saving || uploading) && <div role="status" className="ph-form-feedback ph-form-feedback-progress"><Loader2 size={24} className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />{saving ? 'Saving your profile…' : 'Uploading photos…'}</div>}
      {message && <div role="status" className="ph-form-feedback ph-form-feedback-success"><CheckCircle2 size={24} className="shrink-0" aria-hidden="true" /><span>{message}.{returnTo && <> <Link href={returnTo} className="underline">Return to event</Link></>}</span></div>}
      {error && <div role="alert" className="ph-form-feedback ph-form-feedback-error"><AlertCircle size={24} className="shrink-0" aria-hidden="true" />{error}</div>}
    </form>
  </div>
}

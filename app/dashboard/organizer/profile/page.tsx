'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { getClientUser } from '@/lib/auth'
import { uploadImage } from '@/lib/upload-image'
import type { OrganizerProfile } from '@/lib/local-store'

const empty = { organizationName: '', description: '', city: '', contactEmail: '', contactPhone: '', logoUrl: '', instagram: '', facebook: '', website: '' }
const fields: { key: keyof typeof empty; label: string; type?: string }[] = [
  { key: 'organizationName', label: 'Organization or organizer name' }, { key: 'description', label: 'About the organizer' },
  { key: 'city', label: 'City or area' }, { key: 'contactEmail', label: 'Public contact email', type: 'email' },
  { key: 'contactPhone', label: 'Public contact number', type: 'tel' }, { key: 'instagram', label: 'Instagram URL', type: 'url' },
  { key: 'facebook', label: 'Facebook URL', type: 'url' }, { key: 'website', label: 'Website URL', type: 'url' },
]

export default function OrganizerProfilePage() {
  const router = useRouter()
  const [userId, setUserId] = useState('')
  const [form, setForm] = useState(empty)
  const [loading, setLoading] = useState(true)
  const [activity, setActivity] = useState<'uploading' | 'saving' | null>(null)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    getClientUser().then(async user => {
      if (!user || user.role !== 'ORGANIZER') { router.push('/login'); return }
      setUserId(user.userId)
      const res = await fetch('/api/organizer-profile')
      if (!res.ok) throw new Error(await res.text())
      const profile = (await res.json()).data as OrganizerProfile | null
      if (profile) setForm({ ...empty, ...profile })
    }).catch(err => setLoadError(err.message)).finally(() => setLoading(false))
  }, [router])

  async function upload(file: File | undefined) {
    if (!file) return
    setActivity('uploading'); setError(''); setSaved(false)
    try { const url = await uploadImage(file); setForm(previous => ({ ...previous, logoUrl: url })) }
    catch (err) { setError((err as Error).message) }
    finally { setActivity(null) }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault(); setActivity('saving'); setError(''); setSaved(false)
    try {
      const res = await fetch('/api/organizer-profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      if (!res.ok) throw new Error(await res.text())
      setSaved(true)
    } catch (err) { setError((err as Error).message) }
    finally { setActivity(null) }
  }

  if (loading) return <p className="mx-auto max-w-3xl p-6">Loading profile...</p>
  return <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">Organizer profile</h1><div className="flex gap-2">{userId && <Link href={`/organizers/${userId}`} className="ph-btn ph-btn-ghost">Preview public profile</Link>}<Link href="/dashboard/organizer" className="ph-btn ph-btn-ghost">Back</Link></div></div>
    <form onSubmit={save} className="ph-card space-y-5 p-4 sm:p-6">
      {loadError && <div role="alert" className="ph-form-feedback ph-form-feedback-error"><AlertCircle size={24} className="shrink-0" aria-hidden="true" />Could not load your profile: {loadError}</div>}
      <fieldset disabled={activity !== null || Boolean(loadError)} className="space-y-5">
      <div><label htmlFor="logo" className="ph-label">Logo or organizer photo</label><input id="logo" name="logo" type="file" accept="image/jpeg,image/png,image/webp" className="ph-input" onChange={e => upload(e.target.files?.[0])} />{form.logoUrl && <img src={form.logoUrl} alt="Organizer logo preview" className="mt-2 h-24 w-24 rounded-lg object-cover" />}</div>
      {fields.map(field => <div key={field.key}><label htmlFor={field.key} className="ph-label">{field.label}</label>{field.key === 'description' ? <textarea id={field.key} name={field.key} rows={4} className="ph-input" value={form[field.key]} onChange={e => { setSaved(false); setForm(previous => ({ ...previous, [field.key]: e.target.value })) }} /> : <input id={field.key} name={field.key} type={field.type || 'text'} className="ph-input" required={field.key === 'organizationName'} value={form[field.key]} onChange={e => { setSaved(false); setForm(previous => ({ ...previous, [field.key]: e.target.value })) }} />}</div>)}
      </fieldset>
      <button type="submit" disabled={activity !== null || Boolean(loadError)} className="ph-btn ph-btn-primary w-full justify-center">{activity === 'saving' ? 'Saving…' : activity === 'uploading' ? 'Uploading photo…' : 'Save profile'}</button>
      {activity && <div role="status" className="ph-form-feedback ph-form-feedback-progress"><Loader2 size={24} className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />{activity === 'saving' ? 'Saving your profile…' : 'Uploading photo…'}</div>}
      {saved && <div role="status" className="ph-form-feedback ph-form-feedback-success"><CheckCircle2 size={24} className="shrink-0" aria-hidden="true" />Profile saved.</div>}
      {error && <div role="alert" className="ph-form-feedback ph-form-feedback-error"><AlertCircle size={24} className="shrink-0" aria-hidden="true" />{error}</div>}
    </form>
  </div>
}

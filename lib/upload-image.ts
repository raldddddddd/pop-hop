export async function uploadImage(file: File) {
  const form = new FormData()
  form.set('file', file)
  const res = await fetch('/api/media', { method: 'POST', body: form })
  if (!res.ok) throw new Error(await res.text() || 'Could not upload image')
  return (await res.json()).url as string
}

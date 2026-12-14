import EventForm from '@/components/EventForm'

export default async function Page({ searchParams }: { searchParams: Promise<{ copyFrom?: string }> }) {
  const { copyFrom } = await searchParams
  return <EventForm copyFrom={copyFrom} />
}

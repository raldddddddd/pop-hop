import EventForm from '@/components/EventForm'

export default async function Page({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params
  return <EventForm eventId={eventId} />
}

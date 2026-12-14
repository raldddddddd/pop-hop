import type { Announcement, Application, Booth, Event, Message, VendorProfile } from '@/lib/local-store'

export type PublicUser = { id: string; name: string; email: string; role: 'VENDOR' | 'ORGANIZER' }
export type EventView = Event & { applications: Pick<Application, 'status' | 'paymentStatus'>[]; _count: { applications: number }; collaborators: PublicUser[] }
export type VendorApplication = Omit<Application, 'paymentFile' | 'documentFile'> & { event: Event; booth: Pick<Booth, 'id' | 'number'> | null; bookings: { date: string; number?: number; checkedInAt?: string }[]; documentUrl: string | null }
export type OrganizerApplication = VendorApplication & { user: PublicUser & { vendorProfile: VendorProfile | null } }
export type BoothView = Booth & { vendor: Pick<PublicUser, 'id' | 'name'> | null }
export type AnnouncementView = Announcement
export type MessageView = Message & { sender: { name: string } }
export type ThreadView = { key: string; eventId: string; eventTitle: string; otherUser: PublicUser; lastMessage: string; lastAt: string }

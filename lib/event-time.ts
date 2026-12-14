const MANILA_OFFSET = 8 * 60 * 60 * 1000

export function eventDays(event: { date: string; durationDays: number }) {
  const start = Date.parse(`${event.date.slice(0, 10)}T00:00:00Z`)
  return Array.from({ length: event.durationDays || 1 }, (_, index) => new Date(start + index * 86400000).toISOString().slice(0, 10))
}

export function isEventCurrent(event: { date: string; durationDays: number }, now = Date.now()) {
  return isTodayOrLaterInManila(eventDays(event).at(-1)!, now)
}

export function isTodayOrLaterInManila(date: string, now = Date.now()) {
  return date.slice(0, 10) >= new Date(now + MANILA_OFFSET).toISOString().slice(0, 10)
}

export function eventEndTime(date: string, durationDays: number) {
  return Date.parse(`${date.slice(0, 10)}T00:00:00+08:00`) + durationDays * 86400000
}

export function shortPaymentWindow(event: { date: string; durationDays: number }) {
  const today = new Date(Date.now() + MANILA_OFFSET).toISOString().slice(0, 10)
  const twoDays = new Date(Date.parse(`${today}T00:00:00Z`) + 2 * 86400000).toISOString().slice(0, 10)
  return [twoDays, ...eventDays(event).filter(day => isTodayOrLaterInManila(day))].sort()[0]
}

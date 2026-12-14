'use client'

type PositionedBooth = { id: string; number: number; x?: number; y?: number; vendorId: string | null }

export default function BoothFloorPlan({ imageUrl, booths, selectedId, onPlace, onBoothClick }: {
  imageUrl: string
  booths: PositionedBooth[]
  selectedId?: string | null
  onPlace?: (x: number, y: number) => void
  onBoothClick?: (booth: PositionedBooth) => void
}) {
  return <div className="relative inline-block w-full overflow-hidden rounded-xl border-2 border-[var(--ph-ink)] bg-[var(--surface-alt)]">
    <img src={imageUrl} alt="Venue floor plan" className="block h-auto w-full" />
    {onPlace && <button type="button" aria-label="Place selected booth on the floor plan" className="absolute inset-0 w-full cursor-crosshair" onClick={event => {
      const rect = event.currentTarget.getBoundingClientRect()
      onPlace(Math.round(((event.clientX - rect.left) / rect.width) * 1000) / 10, Math.round(((event.clientY - rect.top) / rect.height) * 1000) / 10)
    }} />}
    {booths.filter(booth => booth.x !== undefined && booth.y !== undefined).map(booth => <button
      key={booth.id}
      type="button"
      aria-label={`Booth ${booth.number}${booth.vendorId ? ', occupied' : ', available'}`}
      aria-pressed={selectedId === booth.id}
      onClick={() => onBoothClick?.(booth)}
      className="absolute flex h-9 min-w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md border-2 border-[var(--ph-ink)] px-1 text-xs font-extrabold text-[var(--ph-ink)] shadow-sm focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[var(--ph-blue)]"
      style={{ left: `${booth.x}%`, top: `${booth.y}%`, background: selectedId === booth.id ? 'var(--ph-yellow)' : booth.vendorId ? 'var(--ph-magenta)' : 'var(--ph-green)' }}
    >{booth.number}</button>)}
  </div>
}

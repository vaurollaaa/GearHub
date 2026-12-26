import { Link } from 'react-router-dom'
import { PinIcon, StarIcon } from './icons'
import { formatRupiah } from '../lib/format'

function ratingLabel(rating, count) {
  return count <= 0 ? 'Baru' : `${rating} (${count})`
}

// Kartu gear seperti GearCard.kt di Android; lebarnya mengikuti grid.
export default function GearTile({ gear, distanceLabel, matchHint, className = '' }) {
  const shown = distanceLabel
    ? /^\d/.test(distanceLabel)
      ? `±${distanceLabel}`
      : distanceLabel
    : null

  return (
    <Link
      to={`/gear/${gear.id}`}
      className={`group flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-white p-2.5 transition hover:-translate-y-0.5 hover:border-brand-blue/40 hover:shadow-md ${className}`}
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-neutral-100">
        {gear.image_url && (
          <img
            src={gear.image_url}
            alt={gear.name}
            loading="lazy"
            className="size-full object-contain p-3 transition group-hover:scale-105"
          />
        )}
        <span className="absolute bottom-2 left-2 rounded-full bg-brand-blue px-2.5 py-1 text-xs font-semibold text-white">
          {formatRupiah(gear.price_per_day)}
          <span className="font-normal">/hari</span>
        </span>
      </div>

      <div className="flex items-center gap-1 px-0.5 text-xs text-neutral-600">
        <StarIcon className="size-3.5 text-brand-yellow" />
        {ratingLabel(gear.rating_avg, gear.rating_count)}
      </div>

      <p className="line-clamp-2 min-h-[2.5rem] px-0.5 text-sm font-semibold leading-5">{gear.name}</p>

      {matchHint && (
        <span className="mx-0.5 w-fit max-w-full truncate rounded-md bg-brand-blue/10 px-1.5 py-0.5 text-[11px] text-brand-blue">
          {matchHint}
        </span>
      )}

      <div className="mt-auto flex items-center gap-1 px-0.5 pb-0.5 text-xs text-neutral-700">
        <PinIcon className="size-3.5 shrink-0" />
        <span className="min-w-0 truncate">{gear.pickup_location}</span>
        {shown && <span className="shrink-0 whitespace-nowrap text-neutral-500">({shown})</span>}
      </div>
    </Link>
  )
}

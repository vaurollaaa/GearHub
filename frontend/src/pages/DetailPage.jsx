import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import AvailabilityCalendar from '../components/AvailabilityCalendar'
import FlowShell from '../components/FlowShell'
import { PinIcon, StarIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { formatRupiah, initials } from '../lib/format'
import { useLocationPref } from '../lib/locationPref'
import { gearDistanceLabel } from '../lib/serviceAreas'
import { useApi } from '../lib/useApi'

const TABS = ['Ringkasan', 'Spesifikasi', 'Kelengkapan']
const CONDITION_LABEL = { sangat_baik: 'Sangat baik', baik: 'Baik' }

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 16V4M7 9l5-5 5 5M5 14v5h14v-5" />
    </svg>
  )
}

function reviewDate(value) {
  const d = new Date(value)
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

function Stars({ rating }) {
  return (
    <span className="flex" aria-label={`${rating} dari 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} className={`size-4 ${n <= rating ? 'text-brand-yellow' : 'text-neutral-200'}`} />
      ))}
    </span>
  )
}

export default function DetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const loc = useLocationPref()
  const [shareNote, setShareNote] = useState('')
  const { data: gear, loading, error } = useApi(`/gears/${id}`)
  const { data: bookings } = useApi(`/gears/${id}/bookings`)
  const { data: reviews } = useApi(`/gears/${id}/reviews`)
  const [tab, setTab] = useState('Ringkasan')
  const [slide, setSlide] = useState(0)
  const [calendarOpen, setCalendarOpen] = useState(false)

  function goBack() {
    if (location.key === 'default') navigate('/beranda')
    else navigate(-1)
  }

  if (loading) return <p className="p-10 text-center text-neutral-600">Memuat...</p>
  if (error) {
    return (
      <div className="p-10 text-center">
        <p className="text-red-700">{error}</p>
        <button type="button" onClick={goBack} className="mt-4 underline">
          Kembali
        </button>
      </div>
    )
  }

  const isOwner = gear.owner.id === user.id
  const distance = gearDistanceLabel(gear, loc.area, loc.activePoint, loc.usingGps)
  const distanceText = distance === 'Di area ini' ? distance : `±${distance}`

  async function share() {
    const text = `Cek ${gear.name} di GearHub (${formatRupiah(gear.price_per_day)}/hari, ${gear.pickup_location}) milik ${gear.owner.full_name}.`
    try {
      if (navigator.share) {
        await navigator.share({ title: gear.name, text, url: window.location.href })
      } else {
        await navigator.clipboard.writeText(`${text} ${window.location.href}`)
        setShareNote('Tautan disalin')
        setTimeout(() => setShareNote(''), 2500)
      }
    } catch {
      // dibatalkan atau tidak didukung: tidak ada yang perlu dilakukan
    }
  }
  const reviewList = reviews ?? []
  const rating =
    gear.rating_count > 0 ? `${gear.rating_avg.toFixed(1)} (${gear.rating_count})` : 'Baru'

  const aside = (
    <>
      <section className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
        <p className="text-3xl font-bold">
          {formatRupiah(gear.price_per_day)}
          <span className="text-base font-normal text-neutral-600">/hari</span>
        </p>

        <div className="flex items-center gap-3 border-y border-neutral-100 py-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-linear-to-b from-brand-yellow to-amber-600 text-lg font-bold text-white">
            {initials(gear.owner.full_name)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{gear.owner.full_name}</p>
            <p className="flex items-center gap-1 text-sm text-neutral-700">
              <PinIcon className="size-4 shrink-0" />
              <span className="truncate">
                {gear.pickup_location} ({distanceText})
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={share}
            aria-label="Bagikan gear"
            title={shareNote || 'Bagikan gear'}
            className="ml-auto flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-neutral-100"
          >
            <ShareIcon />
          </button>
        </div>
        {shareNote && <p role="status" className="-mt-2 text-xs text-green-700">{shareNote}</p>}

        <button
          type="button"
          onClick={() => setCalendarOpen(true)}
          className="rounded-xl border border-neutral-300 py-3 text-sm font-semibold hover:border-brand-blue hover:text-brand-blue"
        >
          Cek ketersediaan
        </button>

        {isOwner ? (
          <button
            type="button"
            disabled
            className="w-full rounded-xl bg-brand-yellow py-3.5 text-lg font-semibold text-black opacity-50"
          >
            Ini gear milikmu
          </button>
        ) : (
          <Link
            to={`/gear/${gear.id}/sewa`}
            className="block w-full rounded-xl bg-brand-yellow py-3.5 text-center text-lg font-semibold text-black hover:brightness-95"
          >
            Ajukan sewa
          </Link>
        )}
      </section>
    </>
  )

  const mobileCta = isOwner ? (
    <button type="button" disabled className="w-full rounded-xl bg-brand-yellow py-3.5 text-base font-semibold text-black opacity-50">
      Ini gear milikmu
    </button>
  ) : (
    <Link to={`/gear/${gear.id}/sewa`} className="block w-full rounded-xl bg-brand-yellow py-3.5 text-center text-base font-semibold text-black">
      Ajukan sewa
    </Link>
  )

  return (
    <FlowShell title="Detail gear" subtitle={gear.name} onBack={goBack} aside={aside} asideDesktopOnly footer={mobileCta} footerMobileOnly width="max-w-6xl" floatingBack>
      <div className="-mx-4 sm:-mx-6 lg:mx-0 lg:rounded-2xl lg:border lg:border-neutral-200 lg:bg-white lg:p-4">
        <div className="relative aspect-[4/3] overflow-hidden rounded-b-3xl bg-neutral-200 lg:rounded-xl lg:bg-neutral-100">
          <img
            src={gear.images[slide]}
            alt={gear.name}
            className="absolute inset-0 size-full object-contain p-6 sm:p-10"
          />
        </div>
        {gear.images.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden px-4 sm:px-6 lg:px-0">
            {gear.images.map((url, i) => (
              <button
                key={url}
                type="button"
                onClick={() => setSlide(i)}
                aria-label={`Foto ${i + 1}`}
                className={`size-20 shrink-0 overflow-hidden rounded-xl border-2 bg-neutral-100 ${
                  i === slide ? 'border-brand-blue' : 'border-transparent hover:border-neutral-300'
                }`}
              >
                <img src={url} alt="" className="size-full object-contain p-1.5" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="min-w-0 flex-1 text-xl font-bold uppercase leading-tight lg:text-2xl lg:normal-case">{gear.name}</h1>
        <p className="hidden items-center gap-1 rounded-full bg-white px-3 py-1.5 text-sm font-semibold ring-1 ring-neutral-200 lg:flex">
          <StarIcon className="size-4 text-brand-yellow" />
          {rating}
        </p>
      </div>

      <div className="-mt-2 flex flex-col gap-3 lg:hidden">
        <div className="flex items-center justify-between">
          <p className="text-3xl font-bold">
            {formatRupiah(gear.price_per_day)}
            <span className="text-sm font-normal text-neutral-600">/hari</span>
          </p>
          <p className="flex items-center gap-1 text-sm font-semibold">
            <StarIcon className="size-4 text-brand-yellow" />
            {rating}
          </p>
        </div>
        <button type="button" onClick={() => setCalendarOpen(true)} className="w-fit text-sm text-neutral-700 underline">
          Cek ketersediaan
        </button>
        <div className="flex items-center gap-3 border-t border-neutral-100 pt-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-linear-to-b from-brand-yellow to-amber-600 text-base font-bold text-white">
            {initials(gear.owner.full_name)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{gear.owner.full_name}</p>
            <p className="flex items-center gap-1 text-sm text-neutral-700">
              <PinIcon className="size-4 shrink-0" />
              <span className="truncate">{gear.pickup_location} ({distanceText})</span>
            </p>
          </div>
          <button type="button" onClick={share} aria-label="Bagikan gear" className="ml-auto flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-neutral-100">
            <ShareIcon />
          </button>
        </div>
        {shareNote && <p role="status" className="text-xs text-green-700">{shareNote}</p>}
      </div>

      <section className="lg:rounded-2xl lg:border lg:border-neutral-200 lg:bg-white">
        <div role="tablist" className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:gap-1 lg:border-b lg:border-neutral-200 lg:px-3">
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              onClick={() => setTab(name)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium lg:rounded-none lg:py-3.5 ${
                tab === name
                  ? 'bg-neutral-100 font-bold text-black lg:border-b-[3px] lg:border-brand-blue lg:bg-transparent lg:text-brand-blue'
                  : 'text-neutral-400 hover:text-black lg:text-neutral-500'
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="min-h-24 py-4 lg:min-h-40 lg:p-5">
          {tab === 'Ringkasan' && (
            <>
              <ul className="list-disc space-y-1.5 pl-5 leading-7">
                {gear.highlights.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className="mt-4 inline-block rounded-full bg-neutral-100 px-3 py-1 text-sm text-neutral-700">
                Kondisi: {CONDITION_LABEL[gear.condition] ?? gear.condition}
              </p>
            </>
          )}
          {tab === 'Spesifikasi' && (
            <dl className="divide-y divide-neutral-100">
              {gear.specs.map((spec) => (
                <div key={spec.name} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-neutral-600">{spec.name}</dt>
                  <dd className="text-right font-medium">{spec.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {tab === 'Kelengkapan' && (
            <ul className="grid gap-2 sm:grid-cols-2">
              {gear.items.map((item) => (
                <li key={item} className="rounded-xl bg-neutral-50 px-4 py-2.5 text-sm">
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="border-t border-neutral-200 pt-4 lg:rounded-2xl lg:border lg:bg-white lg:p-5">
        <h2 className="text-lg font-bold">Ulasan</h2>
        {reviews == null ? (
          <p className="mt-3 text-sm text-neutral-600">Memuat ulasan...</p>
        ) : reviewList.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-600">
            Belum ada ulasan. Jadi penyewa pertama yang mengulas gear ini.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-neutral-100">
            {reviewList.map((r, i) => (
              <li key={i} className="flex flex-col gap-1 py-3.5">
                <div className="flex items-center gap-3">
                  <p className="flex-1 text-sm font-semibold">{r.reviewer_name || 'Penyewa'}</p>
                  {reviewDate(r.created_at) && (
                    <p className="text-xs text-neutral-500">{reviewDate(r.created_at)}</p>
                  )}
                </div>
                <Stars rating={r.rating} />
                {r.comment && <p className="text-sm text-neutral-700">{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {calendarOpen && (
        <AvailabilityCalendar
          gear={gear}
          bookings={bookings ?? []}
          onClose={() => setCalendarOpen(false)}
        />
      )}
    </FlowShell>
  )
}

import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import AvailabilityCalendar from '../components/AvailabilityCalendar'
import FlowShell from '../components/FlowShell'
import { PinIcon, StarIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { formatRupiah, initials } from '../lib/format'
import { useApi } from '../lib/useApi'

const TABS = ['Ringkasan', 'Spesifikasi', 'Kelengkapan', 'Ulasan']
const CONDITION_LABEL = { sangat_baik: 'Sangat baik', baik: 'Baik' }

export default function DetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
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
              <span className="truncate">{gear.pickup_location}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCalendarOpen(true)}
          className="rounded-xl border border-neutral-300 py-3 text-sm font-semibold hover:border-brand-blue hover:text-brand-blue"
        >
          Cek ketersediaan
        </button>

        {isOwner ? (
          <p className="rounded-xl bg-neutral-100 px-4 py-3 text-center text-sm text-neutral-700">
            Ini gear milikmu.
          </p>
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

  return (
    <FlowShell title="Detail gear" subtitle={gear.name} onBack={goBack} aside={aside} width="max-w-6xl">
      <div className="rounded-2xl border border-neutral-200 bg-white p-3 sm:p-4">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-neutral-100">
          <img
            src={gear.images[slide]}
            alt={gear.name}
            className="absolute inset-0 size-full object-contain p-6 sm:p-10"
          />
        </div>
        {gear.images.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto">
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
        <h1 className="min-w-0 flex-1 text-2xl font-bold leading-tight">{gear.name}</h1>
        <p className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-sm font-semibold ring-1 ring-neutral-200">
          <StarIcon className="size-4 text-brand-yellow" />
          {rating}
        </p>
      </div>

      <section className="rounded-2xl border border-neutral-200 bg-white">
        <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-neutral-200 px-3">
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              onClick={() => setTab(name)}
              className={`shrink-0 px-4 py-3.5 text-sm font-medium ${
                tab === name
                  ? 'border-b-[3px] border-brand-blue font-bold text-brand-blue'
                  : 'text-neutral-500 hover:text-black'
              }`}
            >
              {name}
              {name === 'Ulasan' && reviewList.length > 0 && (
                <span className="ml-1.5 text-xs text-neutral-500">{reviewList.length}</span>
              )}
            </button>
          ))}
        </div>

        <div className="min-h-40 p-5">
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
          {tab === 'Ulasan' &&
            (reviewList.length === 0 ? (
              <p className="py-6 text-center text-neutral-600">Belum ada ulasan untuk gear ini.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {reviewList.map((r, i) => (
                  <li key={i} className="py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium">{r.reviewer_name}</p>
                      <p className="flex items-center gap-1 text-sm">
                        <StarIcon className="size-4 text-brand-yellow" />
                        {r.rating}
                      </p>
                    </div>
                    {r.comment && <p className="mt-1 text-sm text-neutral-700">{r.comment}</p>}
                    <p className="mt-1 text-xs text-neutral-500">{r.created_at}</p>
                  </li>
                ))}
              </ul>
            ))}
        </div>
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

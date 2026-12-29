import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AlertDialog from '../components/AlertDialog'
import GearTile from '../components/GearTile'
import { BellIcon, ChevronDownIcon, PinIcon, SearchIcon, ArrowRightIcon } from '../components/icons'
import LocationDialog from '../components/LocationDialog'
import { useAuth } from '../context/AuthContext'
import { initials, todayISO } from '../lib/format'
import { CATEGORIES as CATEGORY_META } from '../lib/categories'
import { useLocationPref } from '../lib/locationPref'
import { formatDateRange } from '../lib/rentalUi'
import { CATEGORIES, EMPTY_CRITERIA, filterAndSort } from '../lib/searchEngine'
import { gearDistanceLabel } from '../lib/serviceAreas'
import { useApi } from '../lib/useApi'

const CATEGORY_IMAGE = Object.fromEntries(CATEGORY_META.map((c) => [c.name, c.image]))

const STATUS_LABEL = { pending: 'Menunggu', active: 'Sedang disewa' }

function SectionHeader({ title, to, linkLabel = 'Lihat semua' }) {
  return (
    <div className="flex items-center">
      <h2 className="flex-1 text-lg font-bold lg:text-2xl">{title}</h2>
      <Link to={to} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold text-brand-blue hover:bg-brand-blue/10">
        <span className="hidden lg:inline">{linkLabel}</span>
        <ArrowRightIcon className="size-5 lg:size-4" aria-label={linkLabel} />
      </Link>
    </div>
  )
}

export default function HomePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const loc = useLocationPref()
  const { data: gearData, loading } = useApi('/gears?limit=100')
  const { data: rentalData } = useApi('/rentals/mine') // gagal (403) untuk akun belum verifikasi: dianggap kosong
  const [sheet, setSheet] = useState(null) // 'location' | 'notifications'
  const [query, setQuery] = useState('')

  const gears = gearData ?? []
  const nearby = useMemo(
    () => filterAndSort(gears, EMPTY_CRITERIA, todayISO(), loc.activePoint).slice(0, 10),
    [gears, loc.activePoint],
  )
  const activeRentals = (rentalData ?? []).filter((r) => r.status === 'pending' || r.status === 'active')
  const gearNames = useMemo(() => Object.fromEntries(gears.map((g) => [g.id, g.name])), [gears])
  const verified = rentalData != null

  function submitSearch(e) {
    e.preventDefault()
    const q = query.trim()
    navigate(q ? `/pencarian?q=${encodeURIComponent(q)}` : '/pencarian')
  }

  return (
    <div className="-mx-4 -mt-5 flex flex-col gap-0 sm:-mx-6 lg:mx-0 lg:mt-0 lg:gap-10">
      <section
        className="relative overflow-hidden bg-brand-blue px-4 pb-10 pt-5 text-white sm:px-6 lg:-mt-8 lg:ml-[calc(50%-50vw+8rem)] lg:w-[calc(100vw-16rem)] lg:p-0"
        style={{
          backgroundImage:
            'radial-gradient(circle at 96% 6%, rgba(245,197,66,0.55), rgba(245,197,66,0) 40%), radial-gradient(circle at 2% 90%, rgba(245,197,66,0.45), rgba(245,197,66,0) 30%)',
        }}
      >
        <div className="mx-auto w-full max-w-6xl lg:px-10 lg:py-12">
        <div className="flex items-center gap-3">
          <PinIcon className="size-7 shrink-0" />
          <button type="button" onClick={() => setSheet('location')} className="min-w-0 flex-1 text-left">
            <span className="block text-sm opacity-90">Lokasi pencarian</span>
            <span className="flex items-center text-base font-semibold">
              <span className="truncate">{loc.area}</span>
              <ChevronDownIcon className="size-5 shrink-0" aria-label="Ganti lokasi" />
            </span>
          </button>
          <button
            type="button"
            aria-label="Notifikasi"
            onClick={() => setSheet('notifications')}
            className="relative flex size-11 items-center justify-center rounded-xl bg-white/25 hover:bg-white/35"
          >
            <BellIcon />
            {activeRentals.length > 0 && verified && (
              <span className="absolute right-2 top-2 size-2.5 rounded-full bg-brand-yellow ring-2 ring-brand-blue" />
            )}
          </button>
          <Link
            to="/profil"
            aria-label="Profil"
            className="flex size-11 items-center justify-center rounded-xl bg-brand-yellow text-lg font-semibold text-black lg:hidden"
          >
            {initials(user?.full_name ?? '')}
          </Link>
        </div>

        <form onSubmit={submitSearch} className="mt-4 flex items-center gap-2 rounded-lg bg-white px-3 shadow-sm lg:hidden">
          <SearchIcon className="size-5 shrink-0 text-neutral-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari gear..."
            aria-label="Cari gear"
            className="min-w-0 flex-1 bg-transparent py-3 text-base text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          />
        </form>

        <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 lg:mt-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-6">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold leading-tight sm:text-2xl lg:text-4xl lg:font-bold">Punya ide, tapi belum punya gear?</h1>
            <p className="mt-2 max-w-xl text-sm opacity-95 lg:mt-3 lg:text-base">
              Temukan perlengkapan yang kamu butuhkan untuk project berikutnya.
            </p>
            <Link to="/pencarian" className="mt-4 inline-block rounded-full bg-white px-5 py-2 text-sm font-semibold text-brand-blue lg:hidden">
              Telusuri
            </Link>

            <form onSubmit={submitSearch} className="mt-6 hidden max-w-xl items-center gap-2 rounded-2xl bg-white p-1.5 shadow-lg lg:flex">
              <SearchIcon className="ml-3 size-5 shrink-0 text-neutral-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari gear…"
                aria-label="Cari gear"
                className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none"
              />
              <button type="submit" className="rounded-xl bg-brand-yellow px-5 py-2.5 text-sm font-semibold text-black hover:brightness-95">
                Telusuri
              </button>
            </form>
          </div>
          <img
            src="/gears/cat_kamera.webp"
            alt=""
            className="mx-auto h-24 object-contain drop-shadow-2xl sm:h-36 lg:h-64"
          />
        </div>
      </div>
      </section>

      <div className="relative -mt-6 flex flex-col gap-6 rounded-t-3xl bg-white px-4 pb-4 pt-5 sm:px-6 lg:mt-0 lg:gap-10 lg:rounded-none lg:bg-transparent lg:p-0">
      <section className="flex flex-col gap-3 lg:gap-4">
        <SectionHeader title="Kategori" to="/pencarian" />
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:px-0">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => navigate(`/pencarian?kategori=${c}`)}
              className="group flex w-[76px] shrink-0 flex-col items-center gap-1.5 text-center transition lg:w-auto lg:gap-2 lg:rounded-2xl lg:border lg:border-neutral-200 lg:bg-white lg:p-4 lg:hover:border-brand-blue/40 lg:hover:shadow-md"
            >
              <span className="flex size-[76px] shrink-0 items-center justify-center rounded-xl bg-neutral-100 lg:h-28 lg:w-full">
                <img src={CATEGORY_IMAGE[c]} alt="" className="size-full object-contain p-2 transition group-hover:scale-105" />
              </span>
              <span className="text-xs font-medium lg:text-base lg:font-semibold">{c}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3 lg:gap-4">
        <SectionHeader title="Terdekat untukmu" to="/pencarian" />
        {loading && gears.length === 0 ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[260px] animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100" />
            ))}
          </div>
        ) : nearby.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-neutral-300 bg-white px-4 py-10 text-center">
            <p className="text-lg font-bold">Belum ada gear di sekitarmu</p>
            <p className="mt-2 text-sm text-neutral-600">Coba cari gear di semua lokasi.</p>
            <Link to="/pencarian" className="mt-4 rounded-xl bg-brand-yellow px-6 py-3 text-sm font-semibold text-black">
              Cari gear
            </Link>
          </div>
        ) : (
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0 xl:grid-cols-4">
            {nearby.map(({ gear }) => (
              <GearTile
                key={gear.id}
                gear={gear}
                distanceLabel={gearDistanceLabel(gear, loc.area, loc.activePoint, loc.usingGps)}
                className="w-40 shrink-0 lg:w-auto"
              />
            ))}
          </div>
        )}
      </section>
      </div>

      {sheet === 'location' && <LocationDialog onClose={() => setSheet(null)} />}

      {sheet === 'notifications' && (
        <AlertDialog
          title="Notifikasi"
          confirmLabel={activeRentals.length > 0 && verified ? 'Lihat Aktivitas' : undefined}
          onConfirm={() => {
            setSheet(null)
            navigate('/aktivitas')
          }}
          dismissLabel="Tutup"
          onDismiss={() => setSheet(null)}
        >
          {activeRentals.length === 0 ? (
            <p className="text-neutral-600">Belum ada pengingat sewa aktif.</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {activeRentals.slice(0, 5).map((r, i) => (
                <div key={r.id} className={i > 0 ? 'border-t border-neutral-200 pt-2.5' : ''}>
                  <p className="text-sm font-semibold">{gearNames[r.gear_id] ?? r.gear_name}</p>
                  <p className="text-xs text-neutral-600">
                    {STATUS_LABEL[r.status]} • {formatDateRange(r.start_date, r.end_date)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </AlertDialog>
      )}
    </div>
  )
}

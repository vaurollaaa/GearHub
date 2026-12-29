import { useMemo, useState } from 'react'
import PageHeader from '../components/PageHeader'
import { useSearchParams } from 'react-router-dom'
import { FilterSheet, SortSheet, customDateLabel } from '../components/FilterSheet'
import GearTile from '../components/GearTile'
import { ChevronDownIcon, PinIcon, SearchIcon, XIcon } from '../components/icons'
import LocationDialog from '../components/LocationDialog'
import { todayISO } from '../lib/format'
import { useLocationPref } from '../lib/locationPref'
import {
  CATEGORIES,
  EMPTY_CRITERIA,
  SORT_OPTIONS,
  activeSheetFilterCount,
  filterAndSort,
  formatShortRupiah,
  hasActiveAvailability,
  hasAnyActiveFilter,
} from '../lib/searchEngine'
import { AVAILABILITY_OPTIONS } from '../lib/searchEngine'
import { gearDistanceLabel } from '../lib/serviceAreas'
import { useApi } from '../lib/useApi'

function TuneIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </svg>
  )
}

function SwapIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 4v16M4 16l4 4 4-4M16 20V4M12 8l4-4 4 4" />
    </svg>
  )
}

function ControlPill({ label, icon, active, badge, arrow, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex shrink-0 items-center gap-1.5 rounded-full border bg-white px-3.5 py-2 text-sm ${
        active
          ? 'border-brand-blue bg-brand-blue/10 font-semibold text-brand-blue'
          : 'border-neutral-300 font-medium'
      }`}
    >
      {icon}
      {label}
      {badge > 0 && (
        <span className="flex size-[18px] items-center justify-center rounded-full bg-brand-blue text-[11px] text-white">
          {badge}
        </span>
      )}
      {arrow && <ChevronDownIcon className="size-4" />}
    </button>
  )
}

function ActiveTag({ label, onRemove }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Hapus filter ${label}`}
      className="flex shrink-0 items-center gap-1 rounded-full border border-brand-blue bg-brand-blue/10 py-1.5 pl-3 pr-2 text-sm text-brand-blue"
    >
      {label}
      <XIcon className="size-4" />
    </button>
  )
}

function CategoryChip({ label, selected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${
        selected ? 'bg-neutral-900 text-white sm:bg-brand-blue' : 'border border-neutral-200 bg-white text-neutral-400 hover:border-brand-blue sm:border-neutral-300 sm:text-black'
      }`}
    >
      {label}
    </button>
  )
}

function Skeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-neutral-200 bg-white p-2.5">
      <div className="aspect-[4/3] rounded-xl bg-neutral-200" />
      <div className="mt-2 h-3 w-1/3 rounded bg-neutral-200" />
      <div className="mt-2 h-4 w-3/4 rounded bg-neutral-200" />
      <div className="mt-2 h-3 w-1/2 rounded bg-neutral-200" />
    </div>
  )
}

export default function SearchPage() {
  const [params] = useSearchParams()
  const loc = useLocationPref()
  const { data, loading, error } = useApi('/gears?limit=100')
  const [criteria, setCriteria] = useState(() => ({
    ...EMPTY_CRITERIA,
    query: params.get('q') ?? '',
    category: CATEGORIES.includes(params.get('kategori')) ? params.get('kategori') : null,
  }))
  const [sheet, setSheet] = useState(null) // 'filter' | 'sort' | 'location'

  const gears = data ?? []
  const today = todayISO()
  const results = useMemo(
    () => filterAndSort(gears, criteria, today, loc.activePoint),
    [gears, criteria, today, loc.activePoint],
  )
  const update = (patch) => setCriteria((c) => ({ ...c, ...patch }))
  const sortLabel = SORT_OPTIONS.find((o) => o.key === criteria.sortBy).label
  const filtered = hasAnyActiveFilter(criteria)
  const resetAll = () => setCriteria(EMPTY_CRITERIA)

  const availabilityLabel =
    criteria.availability === 'CUSTOM'
      ? (customDateLabel(criteria.customStart, criteria.customEnd) ?? 'Pilih tanggal')
      : AVAILABILITY_OPTIONS.find((o) => o.key === criteria.availability).label

  return (
    <div>
      <PageHeader
        title="Pencarian"
        action={
          <button
            type="button"
            onClick={() => setSheet('location')}
            className="flex items-center gap-2 py-1 text-base font-medium sm:rounded-full sm:border sm:border-neutral-300 sm:bg-white sm:px-4 sm:py-2 sm:text-sm sm:font-semibold sm:hover:border-brand-blue"
          >
            <PinIcon className="size-4 text-brand-blue" />
            {loc.area}
            <ChevronDownIcon className="size-4" aria-label="Ganti lokasi" />
          </button>
        }
      />

      <div className="flex h-12 items-center gap-2 rounded-2xl border border-neutral-300 bg-white px-4 focus-within:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/20">
        <SearchIcon className="size-5 text-neutral-600" />
        <input
          type="text"
          value={criteria.query}
          onChange={(e) => update({ query: e.target.value })}
          placeholder="Cari gear, spek, atau kelengkapan…"
          className="min-w-0 flex-1 bg-transparent text-base focus:outline-none"
        />
        {criteria.query && (
          <button type="button" aria-label="Hapus" onClick={() => update({ query: '' })}>
            <XIcon className="size-5" />
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="-mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:contents">
          <CategoryChip label="Semua" selected={criteria.category == null} onClick={() => update({ category: null })} />
          {CATEGORIES.map((c) => (
            <CategoryChip key={c} label={c} selected={criteria.category === c} onClick={() => update({ category: c })} />
          ))}
        </div>
        <span className="mx-1 hidden h-6 w-px bg-neutral-300 sm:block" />
        <ControlPill
          label="Filter"
          icon={<TuneIcon />}
          active={activeSheetFilterCount(criteria) > 0}
          badge={activeSheetFilterCount(criteria)}
          onClick={() => setSheet('filter')}
        />
        <ControlPill
          label={sortLabel}
          icon={<SwapIcon />}
          active={criteria.sortBy !== 'NEAREST'}
          arrow
          onClick={() => setSheet('sort')}
        />
        {hasActiveAvailability(criteria) && (
          <ActiveTag
            label={availabilityLabel}
            onRemove={() => update({ availability: 'ANY', customStart: null, customEnd: null })}
          />
        )}
        {criteria.maxPricePerDay != null && (
          <ActiveTag
            label={`≤ ${formatShortRupiah(criteria.maxPricePerDay)}`}
            onRemove={() => update({ maxPricePerDay: null })}
          />
        )}
        {criteria.minRating != null && (
          <ActiveTag label={`★ ${criteria.minRating}+`} onRemove={() => update({ minRating: null })} />
        )}
      </div>

      {error && <p className="pt-4 text-sm text-red-700">{error}</p>}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 pt-4 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} />
          ))}
        </div>
      ) : (
        !error && (
          <div>
            <div className="flex items-center py-4">
              <p className="flex-1 text-sm text-neutral-600">
                {results.length} gear {filtered ? 'ditemukan' : 'tersedia'}
              </p>
              {filtered && (
                <button type="button" onClick={resetAll} className="text-sm font-semibold text-brand-blue">
                  Reset semua
                </button>
              )}
            </div>

            {results.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center">
                <SearchIcon className="size-14 text-neutral-400" />
                <p className="mt-4 text-lg font-bold">Gear tidak ditemukan</p>
                <p className="mt-2 text-sm text-neutral-600">
                  {activeSheetFilterCount(criteria) > 0
                    ? 'Coba longgarkan filter harga, rating, atau tanggal sewa'
                    : 'Coba kata kunci atau kategori lain'}
                </p>
                {filtered && (
                  <button
                    type="button"
                    onClick={resetAll}
                    className="mt-5 rounded-xl bg-brand-yellow px-6 py-3 text-sm font-semibold text-black"
                  >
                    Reset semua filter
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
                {results.map(({ gear, matchHint }) => (
                  <GearTile
                    key={gear.id}
                    gear={gear}
                    matchHint={matchHint}
                    distanceLabel={gearDistanceLabel(gear, loc.area, loc.activePoint, loc.usingGps)}
                    className="h-full"
                  />
                ))}
              </div>
            )}
          </div>
        )
      )}

      {sheet === 'filter' && (
        <FilterSheet
          criteria={criteria}
          gears={gears}
          activePoint={loc.activePoint}
          onApply={(draft) => setCriteria(draft)}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'sort' && (
        <SortSheet selected={criteria.sortBy} onSelect={(key) => update({ sortBy: key })} onClose={() => setSheet(null)} />
      )}
      {sheet === 'location' && <LocationDialog onClose={() => setSheet(null)} />}
    </div>
  )
}

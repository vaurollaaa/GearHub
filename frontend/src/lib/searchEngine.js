// Pencarian, filter, dan urutan gear, disalin dari GearSearchFilter.kt di Android.
import { daysBetween, shiftDays, weekdayOf } from './rentDates'
import { gearDistanceKm } from './serviceAreas'

export const SORT_OPTIONS = [
  { key: 'NEAREST', label: 'Terdekat', description: 'Urutkan dari lokasi paling dekat denganmu' },
  { key: 'CHEAPEST', label: 'Termurah', description: 'Harga sewa per hari dari yang paling hemat' },
  { key: 'MOST_EXPENSIVE', label: 'Termahal', description: 'Harga sewa per hari dari yang paling tinggi' },
  { key: 'HIGHEST_RATED', label: 'Rating tertinggi', description: 'Ulasan terbaik dari penyewa sebelumnya' },
]

export const AVAILABILITY_OPTIONS = [
  { key: 'ANY', label: 'Semua tanggal' },
  { key: 'TODAY', label: 'Hari ini' },
  { key: 'THIS_WEEKEND', label: 'Akhir pekan' },
  { key: 'NEXT_3_DAYS', label: '3 hari ke depan' },
  { key: 'CUSTOM', label: 'Pilih tanggal' },
]

export const CATEGORIES = ['Kamera', 'Lensa', 'Audio', 'Lighting']

export const MIN_PRICE_SLIDER = 50000
export const PRICE_SLIDER_STEP = 25000
export const DEFAULT_MAX_PRICE_SLIDER = 500000
export const BUDGET_PRESETS = [100000, 250000, 500000]
export const RATING_OPTIONS = [
  [null, 'Semua'],
  [4.0, '4.0+'],
  [4.5, '4.5+'],
]

export const EMPTY_CRITERIA = {
  query: '',
  category: null,
  sortBy: 'NEAREST',
  maxPricePerDay: null,
  minRating: null,
  availability: 'ANY',
  customStart: null,
  customEnd: null,
}

export function hasActiveAvailability(c) {
  if (c.availability === 'ANY') return false
  if (c.availability === 'CUSTOM') return c.customStart != null
  return true
}

export function activeSheetFilterCount(c) {
  return [c.maxPricePerDay != null, c.minRating != null, hasActiveAvailability(c)].filter(Boolean).length
}

export function hasAnyActiveFilter(c) {
  return (
    activeSheetFilterCount(c) > 0 ||
    c.sortBy !== 'NEAREST' ||
    c.category != null ||
    c.query.trim() !== ''
  )
}

export function clearSheetFilters(c) {
  return {
    ...c,
    maxPricePerDay: null,
    minRating: null,
    availability: 'ANY',
    customStart: null,
    customEnd: null,
  }
}

function tokenize(query) {
  return query.trim() ? query.trim().split(/\s+/) : []
}

const has = (text, token) => (text ?? '').toLowerCase().includes(token.toLowerCase())

function matchesToken(gear, token) {
  return (
    has(gear.name, token) ||
    has(gear.category, token) ||
    has(gear.owner_name, token) ||
    has(gear.pickup_location, token) ||
    gear.specs.some((s) => has(s, token)) ||
    gear.items.some((s) => has(s, token)) ||
    gear.highlights.some((s) => has(s, token))
  )
}

export function matchesQuery(gear, query) {
  return tokenize(query).every((t) => matchesToken(gear, t))
}

export function findMatchHint(gear, query) {
  const tokens = tokenize(query)
  if (tokens.length === 0) return null
  if (tokens.every((t) => has(gear.name, t))) return null
  const rest = tokens.filter((t) => !has(gear.name, t))
  if (rest.length === 0) return null

  for (const t of rest) {
    const spec = gear.specs.find((s) => has(s, t))
    if (spec) return `Spek: ${spec}`
  }
  for (const t of rest) {
    const item = gear.items.find((s) => has(s, t))
    if (item) return `Termasuk: ${item}`
  }
  if (rest.some((t) => has(gear.pickup_location, t))) return `Lokasi: ${gear.pickup_location}`
  if (rest.some((t) => has(gear.owner_name, t))) return `Pemilik: ${gear.owner_name}`
  if (rest.some((t) => has(gear.category, t))) return `Kategori: ${gear.category}`
  for (const t of rest) {
    const line = gear.highlights.find((s) => has(s, t))
    if (line) return line
  }
  return null
}

export function dateRangeFor(c, today) {
  switch (c.availability) {
    case 'TODAY':
      return [today, today]
    case 'THIS_WEEKEND': {
      const day = weekdayOf(today) // 0 = Minggu
      if (day === 0) return [today, today]
      if (day === 6) return [today, shiftDays(today, 1)]
      const saturday = shiftDays(today, 6 - day)
      return [saturday, shiftDays(saturday, 1)]
    }
    case 'NEXT_3_DAYS':
      return [today, shiftDays(today, 2)]
    case 'CUSTOM': {
      if (!c.customStart) return null
      const end = c.customEnd && c.customEnd >= c.customStart ? c.customEnd : c.customStart
      return [c.customStart, end]
    }
    default:
      return null
  }
}

// Rentang [start, end] hari-hari yang dibutuhkan harus ada dalam jadwal pemilik dan tidak
// bertabrakan dengan sewa lain (sewa dihitung dari pickup sampai sebelum hari return).
export function isAvailableForRange(gear, start, end, today) {
  if (start < today || end < start) return false
  if (gear.available_from && start < gear.available_from) return false
  if (gear.available_until && end > gear.available_until) return false
  const endExclusive = shiftDays(end, 1)
  return !gear.booked.some((b) => b.start_date < endExclusive && b.end_date > start)
}

export function priceCeilingFor(gears) {
  const highest = Math.max(0, ...gears.map((g) => g.price_per_day))
  if (highest <= DEFAULT_MAX_PRICE_SLIDER) return DEFAULT_MAX_PRICE_SLIDER
  const step = 50000
  return Math.ceil(highest / step) * step
}

export function filterAndSort(gears, criteria, today, activePoint) {
  const range = dateRangeFor(criteria, today)
  const km = (g) => gearDistanceKm(activePoint, g) ?? Number.MAX_SAFE_INTEGER
  const filtered = gears.filter(
    (g) =>
      (criteria.category == null || g.category === criteria.category) &&
      (criteria.maxPricePerDay == null || g.price_per_day <= criteria.maxPricePerDay) &&
      (criteria.minRating == null || g.rating_avg >= criteria.minRating) &&
      matchesQuery(g, criteria.query) &&
      (range == null || isAvailableForRange(g, range[0], range[1], today)),
  )

  const comparators = {
    NEAREST: (a, b) =>
      km(a) - km(b) || b.rating_avg - a.rating_avg || a.price_per_day - b.price_per_day,
    CHEAPEST: (a, b) => a.price_per_day - b.price_per_day || km(a) - km(b),
    MOST_EXPENSIVE: (a, b) => b.price_per_day - a.price_per_day || km(a) - km(b),
    HIGHEST_RATED: (a, b) =>
      b.rating_avg - a.rating_avg || b.rating_count - a.rating_count || km(a) - km(b),
  }
  return [...filtered]
    .sort(comparators[criteria.sortBy])
    .map((gear) => ({ gear, matchHint: findMatchHint(gear, criteria.query) }))
}

export function formatShortRupiah(amount) {
  if (amount >= 1000000 && amount % 1000000 === 0) return `Rp${amount / 1000000}jt`
  if (amount >= 1000 && amount < 1000000 && amount % 1000 === 0) return `Rp${amount / 1000}rb`
  return `Rp${amount}`
}

export { daysBetween }

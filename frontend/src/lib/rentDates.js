// Aturan tanggal untuk halaman Ajukan sewa, mengikuti BookingAvailability.kt dan
// RentValidator.kt di aplikasi Android. Semua tanggal berupa string "YYYY-MM-DD".
//
// Semantik web: sewa memakai tanggal [mulai, kembali). Hari return tidak dihitung terpakai,
// jadi sewa lain boleh mulai tepat di hari return (sama seperti pengecekan bentrok di backend).

export const MAX_RENTAL_DAYS = 14

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]
const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

function pad(n) {
  return String(n).padStart(2, '0')
}

export function parseISO(iso) {
  const [year, month, day] = iso.split('-').map(Number)
  return { year, month: month - 1, day }
}

export function toISO(year, month, day) {
  return `${year}-${pad(month + 1)}-${pad(day)}`
}

export function weekdayOf(iso) {
  const { year, month, day } = parseISO(iso)
  return new Date(Date.UTC(year, month, day)).getUTCDay()
}

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
}

export function shiftDays(iso, n) {
  const { year, month, day } = parseISO(iso)
  const d = new Date(Date.UTC(year, month, day + n))
  return toISO(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

export function daysBetween(a, b) {
  const pa = parseISO(a)
  const pb = parseISO(b)
  return Math.round(
    (Date.UTC(pb.year, pb.month, pb.day) - Date.UTC(pa.year, pa.month, pa.day)) / 86400000,
  )
}

// "Selasa, 22 Des"
export function formatFieldDate(iso) {
  const { month, day } = parseISO(iso)
  return `${DAY_NAMES[weekdayOf(iso)]}, ${day} ${MONTH_SHORT[month]}`
}

// "22 Des 2026"
export function formatShortDate(iso) {
  const { year, month, day } = parseISO(iso)
  return `${day} ${MONTH_SHORT[month]} ${year}`
}

// Terima data dari API apa pun nama field-nya (start_date/end_date atau start/end).
export function normalizeBookings(raw) {
  return (raw ?? [])
    .map((b) => ({ start: b.start_date ?? b.start, end: b.end_date ?? b.end }))
    .filter((b) => b.start && b.end)
}

export function isOccupied(bookings, iso) {
  return bookings.some((b) => iso >= b.start && iso < b.end)
}

export function isPickupSelectable(gear, bookings, iso, today) {
  if (iso < today) return false
  if (gear.available_from && iso < gear.available_from) return false
  // Sewa minimal 1 hari, jadi return paling cepat besoknya dan harus masih dalam jadwal.
  if (gear.available_until && shiftDays(iso, 1) > gear.available_until) return false
  return !isOccupied(bookings, iso)
}

// Batas return untuk tanggal pickup tertentu: sampai awal sewa berikutnya atau akhir jadwal.
export function returnLimit(gear, bookings, pickup) {
  const nextStart = bookings
    .map((b) => b.start)
    .filter((s) => s > pickup)
    .sort()[0]
  const until = gear.available_until ?? null
  if (nextStart && (!until || nextStart < until)) {
    return { maxDate: nextStart, blockedBy: nextStart }
  }
  return { maxDate: until, blockedBy: null }
}

export function isReturnSelectable(gear, bookings, pickup, iso) {
  if (iso <= pickup) return false
  if (daysBetween(pickup, iso) > MAX_RENTAL_DAYS) return false
  const { maxDate } = returnLimit(gear, bookings, pickup)
  return !maxDate || iso <= maxDate
}

export function validatePickup(pickup, today) {
  if (!pickup) return 'Tanggal pickup wajib dipilih'
  if (pickup < today) return 'Tanggal pickup tidak boleh sebelum hari ini'
  return null
}

export function validateReturn(gear, bookings, pickup, ret) {
  if (!ret) return 'Tanggal return wajib dipilih'
  if (!pickup) return null
  const days = daysBetween(pickup, ret)
  if (days < 1) return 'Tanggal return harus setelah tanggal pickup'
  if (days > MAX_RENTAL_DAYS) return `Durasi sewa maksimal ${MAX_RENTAL_DAYS} hari`
  if (
    (gear.available_from && pickup < gear.available_from) ||
    (gear.available_until && ret > gear.available_until)
  ) {
    return 'Di luar tanggal tersedia'
  }
  if (!isReturnSelectable(gear, bookings, pickup, ret)) {
    return 'Rentang tanggal bertabrakan dengan sewa lain'
  }
  return null
}

export function validatePhone(phone) {
  if (!phone) return 'Nomor telepon wajib diisi'
  if (!/^\d+$/.test(phone)) return 'Nomor telepon hanya boleh berisi angka'
  if (!phone.startsWith('08')) return 'Nomor telepon harus diawali 08'
  if (phone.length < 10 || phone.length > 13) return 'Nomor telepon 10 sampai 13 digit'
  return null
}

// Teks dan aturan tampilan sewa, disalin dari ActivityScreen.kt, DepositPolicy.kt dan
// DepositMessages.kt di aplikasi Android.
import { todayISO } from './format'
import { daysBetween, formatShortDate } from './rentDates'

export const DEPOSIT = 100000
export const MINOR_DAMAGE_PERCENT = 50
export const PER_MISSING_ITEM = 25000
export const PIN_LENGTH = 6

export const DEPOSIT_LABEL = {
  REFUNDED: 'Deposit dikembalikan',
  PARTIAL: 'Deposit dipotong sebagian',
  DISPUTED: 'Sengketa deposit',
  FORFEITED: 'Deposit ditahan',
}

export const CONDITIONS = [
  { value: 'baik', label: 'Baik', hint: 'Tidak ada kerusakan' },
  { value: 'rusak_ringan', label: 'Rusak ringan', hint: 'Goresan kecil atau lecet, masih berfungsi normal' },
  { value: 'rusak_berat', label: 'Rusak berat', hint: 'Retak, penyok, atau tidak berfungsi' },
]

export function formatDateRange(start, end) {
  return `${formatShortDate(start)} – ${formatShortDate(end)}`
}

export function sanitizePin(raw) {
  return raw.replace(/\D/g, '').slice(0, PIN_LENGTH)
}

export function formatPinForDisplay(code) {
  const clean = sanitizePin(code)
  return clean.length === PIN_LENGTH ? `${clean.slice(0, 3)} ${clean.slice(3)}` : clean
}

export function buildQrPayload(rentalId, pin) {
  return `gearhub:pickup:${rentalId}:${sanitizePin(pin)}`
}

// Lencana sewa yang sedang berjalan: "Sisa 2 hari", "Kembali hari ini", "Terlambat 1 hari".
export function rentalBadge(rental) {
  if (rental.status !== 'active') return null
  const left = daysBetween(todayISO(), rental.end_date)
  if (left > 0) return { text: `Sisa ${left} hari`, overdue: false }
  if (left === 0) return { text: 'Kembali hari ini', overdue: false }
  return { text: `Terlambat ${-left} hari`, overdue: true }
}

// Label status, subteks, dan warna kartu sewa (sama dengan RentalCard di Android).
export function cardInfo(r, isOwner) {
  const badge = rentalBadge(r)
  const overdue = badge?.overdue === true
  const cancelled = r.status === 'cancelled'
  const review = r.owner_review
  const depositLabel = r.deposit_status ? DEPOSIT_LABEL[r.deposit_status] : null

  let statusLabel
  if (r.status === 'active') statusLabel = overdue ? 'Terlambat' : 'Sedang disewa'
  else if (r.status === 'pending') statusLabel = 'Menunggu'
  else if (r.status === 'completed') {
    if (isOwner && review === 'PENDING') statusLabel = 'Perlu konfirmasi'
    else if (review === 'DISPUTED') statusLabel = 'Sengketa'
    else statusLabel = 'Selesai'
  } else statusLabel = 'Dibatalkan'

  let subline
  if (r.status === 'active') subline = badge.text
  else if (r.status === 'pending') {
    subline = isOwner ? 'Menunggu diambil penyewa' : 'Ambil gear lalu lakukan cek kondisi'
  } else if (r.status === 'completed') {
    if (isOwner && review === 'PENDING') subline = 'Dikembalikan · menunggu konfirmasimu'
    else if (isOwner && review === 'APPROVED') subline = 'Dikembalikan · kamu konfirmasi'
    else if (isOwner && review === 'DISPUTED') subline = 'Dikembalikan · sengketa (belum selesai)'
    else if (isOwner && review === 'RESOLVED') {
      subline = depositLabel ? `Sengketa selesai · ${depositLabel}` : 'Sengketa selesai'
    } else if (!isOwner && review === 'PENDING') subline = 'Dikembalikan · menunggu konfirmasi pemilik'
    else if (!isOwner && review === 'DISPUTED') subline = 'Disanggah pemilik · Sengketa deposit'
    else if (!isOwner && review === 'APPROVED') {
      subline = depositLabel ? `Dikonfirmasi pemilik · ${depositLabel}` : 'Dikonfirmasi pemilik'
    } else if (!isOwner && review === 'RESOLVED') {
      subline = depositLabel ? `Sengketa selesai · ${depositLabel}` : 'Sengketa selesai'
    } else subline = depositLabel ? `Sudah dikembalikan · ${depositLabel}` : 'Sudah dikembalikan'
  } else {
    subline = depositLabel ? `Sewa dibatalkan · ${depositLabel}` : 'Sewa dibatalkan'
  }

  const statusRed = overdue || cancelled || review === 'DISPUTED'
  const sublineRed = overdue || cancelled || r.deposit_status === 'DISPUTED'
  const sublineTone = sublineRed
    ? 'text-red-700'
    : r.status === 'completed'
      ? 'text-neutral-500'
      : 'text-neutral-600'

  const actionLabel =
    r.status === 'pending' ? 'Cek kondisi' : r.status === 'active' ? 'Kembalikan' : 'Sewa lagi'

  return { statusLabel, subline, statusRed, sublineTone, actionLabel }
}

// Aturan deposit saat pengembalian (DepositPolicy.settle di Android).
export function settleDeposit(condition, includedItems, missingItems) {
  const missing = includedItems.filter((item) => missingItems.includes(item))
  const core = includedItems[0]
  const coreMissing = core !== undefined && missing.includes(core)

  if (condition === 'rusak_berat' || coreMissing) {
    return { deposit: DEPOSIT, deduction: DEPOSIT, status: 'DISPUTED', missing, coreMissing }
  }
  const damageCut = condition === 'rusak_ringan' ? Math.floor((DEPOSIT * MINOR_DAMAGE_PERCENT) / 100) : 0
  const deduction = Math.min(damageCut + missing.length * PER_MISSING_ITEM, DEPOSIT)
  return {
    deposit: DEPOSIT,
    deduction,
    status: deduction === 0 ? 'REFUNDED' : 'PARTIAL',
    missing,
    coreMissing: false,
  }
}

export function deductionLines(condition, s, formatRupiah) {
  if (s.status === 'DISPUTED') {
    const reason = s.coreMissing
      ? `Item utama (${s.missing[0]}) tidak dikembalikan`
      : 'Gear rusak berat'
    return [`${reason}: deposit ditahan 100%`]
  }
  const lines = []
  if (condition === 'rusak_ringan') {
    lines.push(
      `Rusak ringan (${MINOR_DAMAGE_PERCENT}%): ${formatRupiah(Math.floor((s.deposit * MINOR_DAMAGE_PERCENT) / 100))}`,
    )
  }
  if (s.missing.length > 0) {
    lines.push(
      `${s.missing.length} item kurang × ${formatRupiah(PER_MISSING_ITEM)}: ${formatRupiah(s.missing.length * PER_MISSING_ITEM)}`,
    )
  }
  return lines
}

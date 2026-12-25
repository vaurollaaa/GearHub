import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import DatePickerDialog from '../components/DatePickerDialog'
import { ArrowLeftIcon, PinIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { formatRupiah, todayISO } from '../lib/format'
import {
  MAX_RENTAL_DAYS,
  daysBetween,
  formatFieldDate,
  formatShortDate,
  isPickupSelectable,
  isReturnSelectable,
  normalizeBookings,
  returnLimit,
  validatePhone,
  validatePickup,
  validateReturn,
} from '../lib/rentDates'
import { useApi } from '../lib/useApi'

function CalendarIcon({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  )
}

function InfoIcon({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.5h.01" />
    </svg>
  )
}

function DateField({ label, value, error, onClick }) {
  return (
    <div>
      <button type="button" onClick={onClick} className="flex w-full items-center gap-2 py-2 text-left">
        <CalendarIcon className={`size-7 shrink-0 ${error ? 'text-red-700' : 'text-black'}`} />
        <span>
          <span className="block text-sm text-neutral-600">{label}</span>
          <span className={`block text-base font-medium ${value ? 'text-black' : 'text-neutral-400'}`}>
            {value ? formatFieldDate(value) : 'Pilih tanggal'}
          </span>
        </span>
      </button>
      <div className={error ? 'h-0.5 bg-red-700' : 'h-px bg-neutral-500'} />
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  )
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-base">{label}</span>
      <span className="text-base">{value}</span>
    </div>
  )
}

export default function RentRequestPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data: gear, loading, error } = useApi(`/gears/${id}`)
  const { data: rawBookings } = useApi(`/gears/${id}/bookings`)
  const [pickup, setPickup] = useState('')
  const [ret, setRet] = useState('')
  const [phone, setPhone] = useState('')
  const [touched, setTouched] = useState({ pickup: false, ret: false, phone: false })
  const [submitted, setSubmitted] = useState(false)
  const [picker, setPicker] = useState(null) // 'pickup' | 'return' | null

  const datesReady = Boolean(pickup && ret && ret > pickup)
  const {
    data: quote,
    error: quoteError,
    loading: quoteLoading,
  } = useApi(
    datesReady
      ? `/rentals/quote?gear_id=${id}&start_date=${pickup}&end_date=${ret}`
      : null,
  )

  if (loading) return <p className="p-6 text-neutral-600">Memuat...</p>
  if (error) return <p className="p-6 text-red-700">{error}</p>

  const today = todayISO()
  const bookings = normalizeBookings(rawBookings)
  const isOwner = gear.owner.id === user.id
  const depositTooLow = quote ? user.balance < quote.deposit_amount : false

  const pickupError = touched.pickup || submitted ? validatePickup(pickup, today) : null
  const returnError =
    touched.ret || submitted ? validateReturn(gear, bookings, pickup, ret) : null
  const phoneError = touched.phone || submitted ? validatePhone(phone) : null
  const formValid =
    !validatePickup(pickup, today) &&
    !validateReturn(gear, bookings, pickup, ret) &&
    !validatePhone(phone)

  const duration = datesReady ? daysBetween(pickup, ret) : null

  function handlePickupSelected(value) {
    setPickup(value)
    setTouched((t) => ({ ...t, pickup: true }))
    // Kosongkan return bila tidak lagi valid untuk pickup yang baru.
    if (ret && !isReturnSelectable(gear, bookings, value, ret)) {
      setRet('')
      setTouched((t) => ({ ...t, ret: false }))
    }
    setPicker(null)
  }

  function handleReturnSelected(value) {
    setRet(value)
    setTouched((t) => ({ ...t, ret: true }))
    setPicker(null)
  }

  function handlePhoneChange(value) {
    setPhone(value.replace(/\D/g, '').slice(0, 13))
    setTouched((t) => ({ ...t, phone: true }))
  }

  function handleSubmit() {
    setSubmitted(true)
    if (!formValid || !quote || depositTooLow) return
    navigate(`/gear/${id}/bayar?start=${pickup}&end=${ret}`)
  }

  let returnInfo = ''
  if (picker === 'return' && pickup) {
    const limit = returnLimit(gear, bookings, pickup)
    if (limit.blockedBy) {
      returnInfo = `Return maksimal ${formatShortDate(limit.maxDate)}. Gear sudah disewa orang lain mulai ${formatShortDate(limit.blockedBy)}.`
    } else if (limit.maxDate) {
      returnInfo = `Return maksimal ${formatShortDate(limit.maxDate)} (batas tanggal tersedia).`
    }
    returnInfo += ` Durasi sewa maksimal ${MAX_RENTAL_DAYS} hari.`
  }

  const availableRange = `${gear.available_from ? formatShortDate(gear.available_from) : 'sekarang'} \u2013 ${
    gear.available_until ? formatShortDate(gear.available_until) : 'tanpa batas'
  }`

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col pb-4">
      <header className="flex items-center gap-1 px-2 pb-2 pt-2">
        <Link
          to={`/gear/${id}`}
          aria-label="Kembali"
          className="flex size-12 items-center justify-center rounded-full hover:bg-neutral-100"
        >
          <ArrowLeftIcon />
        </Link>
        <h1 className="pl-1 text-[22px] font-bold">Ajukan sewa</h1>
      </header>
      <div className="mx-5 h-px bg-neutral-300" />

      <div className="flex flex-1 flex-col gap-6 px-4 py-4">
        <div className="flex items-center gap-4">
          <div className="flex size-[100px] shrink-0 items-center justify-center">
            <img src={gear.images[0]} alt={gear.name} className="size-full object-contain" />
          </div>
          <div className="flex flex-col gap-1.5">
            <p className="text-base font-medium">{gear.name}</p>
            <p className="text-base">{formatRupiah(gear.price_per_day)}/hari</p>
            <p className="flex items-center gap-1 text-sm">
              <PinIcon className="size-[18px]" />
              {gear.pickup_location}
            </p>
          </div>
        </div>

        {isOwner ? (
          <p className="rounded-xl bg-neutral-100 px-4 py-3 text-sm text-neutral-700">
            Ini gear milikmu, jadi tidak bisa kamu sewa sendiri.
          </p>
        ) : (
          <>
            <section className="flex flex-col gap-3">
              <h2 className="text-[22px] font-medium">Pilih tanggal</h2>
              <p className="text-sm text-neutral-600">Tersedia disewa: {availableRange}</p>
              <div className="grid grid-cols-2 items-start gap-4">
                <DateField
                  label="Pickup"
                  value={pickup}
                  error={pickupError}
                  onClick={() => setPicker('pickup')}
                />
                <DateField
                  label="Return"
                  value={ret}
                  error={returnError}
                  onClick={() => pickup && setPicker('return')}
                />
              </div>
              {duration !== null && (
                <p className="text-sm text-neutral-600">Durasi sewa: {duration} hari</p>
              )}
            </section>

            <section className="flex flex-col gap-3">
              <h2 className="text-[22px] font-medium">Kontak</h2>
              <div>
                <label htmlFor="phone" className="block text-base font-medium">
                  Nomor telepon
                </label>
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="08xxxxxxxxxx"
                  value={phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                  className={`w-full border-b bg-transparent py-2 text-base focus:outline-none ${
                    phoneError
                      ? 'border-b-2 border-red-700'
                      : 'border-neutral-500 focus:border-b-2 focus:border-brand-blue'
                  }`}
                />
                {phoneError && <p className="mt-1 text-xs text-red-700">{phoneError}</p>}
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h2 className="text-[22px] font-medium">Ringkasan pembayaran</h2>
              <SummaryRow label="Harga" value={formatRupiah(gear.price_per_day)} />
              <SummaryRow label="Durasi" value={quote ? `${quote.days} hari` : '-'} />
              <SummaryRow
                label="Biaya layanan"
                value={quote ? formatRupiah(quote.service_fee) : '-'}
              />
              <SummaryRow
                label="Deposit jaminan"
                value={quote ? formatRupiah(quote.deposit_amount) : '-'}
              />
              <SummaryRow label="Saldo GearHub kamu" value={formatRupiah(user.balance)} />
              <div className="flex items-start gap-3">
                <InfoIcon className="size-6 shrink-0 text-neutral-600" />
                <p className="text-xs text-neutral-600">
                  Deposit selalu diambil dari Saldo GearHub dan ditahan sampai sewa selesai.
                  Deposit kembali ke saldo jika gear dikembalikan dalam kondisi baik dan lengkap
                  seperti saat pengambilan.
                </p>
              </div>
              {depositTooLow && (
                <p role="alert" className="text-sm font-medium text-red-700">
                  Saldo GearHub kamu kurang dari deposit {formatRupiah(quote.deposit_amount)}, jadi
                  sewa belum bisa dibayar.
                </p>
              )}
              {quoteError && (
                <p role="alert" className="text-sm font-medium text-red-700">
                  {quoteError}
                </p>
              )}
            </section>
          </>
        )}
      </div>

      <div className="px-4">
        <div className="h-0.5 bg-neutral-200" />
        <div className="flex items-center justify-between py-3">
          <span className="text-2xl">Total</span>
          <span className="text-2xl">{quote ? formatRupiah(quote.total_amount) : '-'}</span>
        </div>
        <button
          type="button"
          disabled={isOwner || !phone || quoteLoading || depositTooLow}
          onClick={handleSubmit}
          className="h-[52px] w-full rounded-xl bg-brand-yellow text-base font-semibold text-black disabled:opacity-60"
        >
          Lanjut
        </button>
      </div>

      {picker === 'pickup' && (
        <DatePickerDialog
          title="Pilih tanggal pickup"
          info="Tanggal abu-abu sudah disewa, di luar jadwal, atau tidak bisa dipakai minimal 1 hari."
          value={pickup || null}
          initialMonth={pickup || gear.available_from || today}
          today={today}
          isSelectable={(iso) => isPickupSelectable(gear, bookings, iso, today)}
          onConfirm={handlePickupSelected}
          onClose={() => setPicker(null)}
        />
      )}
      {picker === 'return' && pickup && (
        <DatePickerDialog
          title="Pilih tanggal return"
          info={returnInfo}
          value={ret || null}
          initialMonth={ret || pickup}
          today={today}
          isSelectable={(iso) => isReturnSelectable(gear, bookings, pickup, iso)}
          onConfirm={handleReturnSelected}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  )
}

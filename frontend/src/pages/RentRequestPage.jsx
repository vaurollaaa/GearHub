import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import DatePickerDialog from '../components/DatePickerDialog'
import FlowShell from '../components/FlowShell'
import { PinIcon } from '../components/icons'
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
      <button
        type="button"
        onClick={onClick}
        className={`flex w-full items-center gap-2.5 border-0 border-b bg-white px-0 py-2 text-left transition hover:border-brand-blue lg:gap-3 lg:rounded-xl lg:border lg:px-4 lg:py-3 ${
          error ? 'border-red-600' : 'border-neutral-400 lg:border-neutral-300'
        }`}
      >
        <CalendarIcon className={`size-6 shrink-0 lg:size-7 ${error ? 'text-red-700' : 'text-brand-blue'}`} />
        <span>
          <span className="block text-xs text-neutral-600">{label}</span>
          <span className={`block text-sm font-semibold lg:text-base ${value ? 'text-black' : 'font-normal text-neutral-400'}`}>
            {value ? formatFieldDate(value) : 'Pilih tanggal'}
          </span>
        </span>
      </button>
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  )
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-neutral-600">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}

function Card({ title, children }) {
  return (
    <section className="flex flex-col gap-3 sm:rounded-2xl sm:border sm:border-neutral-200 sm:bg-white sm:p-5">
      {title && <h2 className="text-lg font-bold">{title}</h2>}
      {children}
    </section>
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

  if (loading) return <p className="p-10 text-center text-neutral-600">Memuat...</p>
  if (error) return <p className="p-10 text-center text-red-700">{error}</p>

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

  const submitBar = (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between lg:border-t lg:border-neutral-200 lg:pt-3">
        <span className="text-lg font-semibold">Total</span>
        <span className="text-2xl font-bold">{quote ? formatRupiah(quote.total_amount) : '-'}</span>
      </div>
      <button
        type="button"
        disabled={isOwner || !phone || quoteLoading || depositTooLow}
        onClick={handleSubmit}
        className="h-[52px] w-full rounded-xl bg-brand-yellow text-base font-semibold text-black hover:brightness-95 disabled:opacity-60"
      >
        Lanjut
      </button>
    </div>
  )

  const summary = (
    <Card title="Ringkasan pembayaran">
      <SummaryRow label="Harga" value={`${formatRupiah(gear.price_per_day)}/hari`} />
      <SummaryRow label="Durasi" value={quote ? `${quote.days} hari` : '-'} />
      <SummaryRow label="Biaya layanan" value={quote ? formatRupiah(quote.service_fee) : '-'} />
      <SummaryRow label="Deposit jaminan" value={quote ? formatRupiah(quote.deposit_amount) : '-'} />
      <SummaryRow label="Saldo GearHub kamu" value={formatRupiah(user.balance)} />
      <div className="flex items-start gap-2.5 rounded-xl bg-neutral-50 p-3">
        <InfoIcon className="size-5 shrink-0 text-neutral-600" />
        <p className="text-xs leading-5 text-neutral-600">
          Deposit selalu diambil dari Saldo GearHub dan ditahan sampai sewa selesai. Deposit kembali
          ke saldo jika gear dikembalikan dalam kondisi baik dan lengkap seperti saat pengambilan.
        </p>
      </div>
      {depositTooLow && (
        <p role="alert" className="text-sm font-medium text-red-700">
          Saldo GearHub kamu kurang dari deposit {formatRupiah(quote.deposit_amount)}, jadi sewa
          belum bisa dibayar.
        </p>
      )}
      {quoteError && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {quoteError}
        </p>
      )}
      <div className="hidden lg:block">{submitBar}</div>
    </Card>
  )

  return (
    <FlowShell title="Ajukan sewa" backTo={`/gear/${id}`} aside={isOwner ? null : summary} footer={isOwner ? null : submitBar} footerMobileOnly>
      <div className="flex items-center gap-4 sm:rounded-2xl sm:border sm:border-neutral-200 sm:bg-white sm:p-4">
        <div className="flex size-24 shrink-0 items-center justify-center rounded-xl bg-neutral-100 sm:size-28">
          <img src={gear.images[0]} alt={gear.name} className="size-full object-contain p-2" />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-lg font-semibold">{gear.name}</p>
          <p className="font-medium text-brand-blue">{formatRupiah(gear.price_per_day)}/hari</p>
          <p className="flex items-center gap-1 text-sm text-neutral-700">
            <PinIcon className="size-[18px] shrink-0" />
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
          <Card title="Pilih tanggal">
            <p className="text-sm text-neutral-600">Tersedia disewa: {availableRange}</p>
            <div className="grid grid-cols-2 items-start gap-4 lg:gap-3">
              <DateField label="Pickup" value={pickup} error={pickupError} onClick={() => setPicker('pickup')} />
              <DateField label="Return" value={ret} error={returnError} onClick={() => pickup && setPicker('return')} />
            </div>
            {duration !== null && <p className="text-sm text-neutral-700 lg:font-medium lg:text-brand-blue">Durasi sewa: {duration} hari</p>}
          </Card>

          <Card title="Kontak">
            <div>
              <label htmlFor="phone" className="mb-1.5 block text-sm font-medium">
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
                className={`h-12 w-full rounded-xl border bg-white px-4 text-base focus:outline-none focus:ring-2 ${
                  phoneError
                    ? 'border-red-600 focus:ring-red-200'
                    : 'border-neutral-300 focus:border-brand-blue focus:ring-brand-blue/20'
                }`}
              />
              {phoneError && <p className="mt-1 text-xs text-red-700">{phoneError}</p>}
            </div>
          </Card>
        </>
      )}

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
    </FlowShell>
  )
}

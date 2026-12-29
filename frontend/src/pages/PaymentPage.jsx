import { useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import FlowShell from '../components/FlowShell'
import { CheckIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'
import { formatRupiah } from '../lib/format'
import { daysBetween } from '../lib/rentDates'
import { useApi } from '../lib/useApi'

const METHOD_LABEL = {
  wallet: 'Saldo GearHub',
  qris: 'QRIS',
  virtual_account: 'Virtual Account',
}

function InfoRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-neutral-600">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  )
}

function formatLongDate(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-3 py-1 text-sm">
      <span className="text-neutral-600">{label}</span>
      <span className="shrink-0 font-medium text-black">{value}</span>
    </div>
  )
}

export default function PaymentPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const start = params.get('start')
  const end = params.get('end')
  const { token, user, updateUser } = useAuth()
  const {
    data: quote,
    error: quoteError,
    loading,
  } = useApi(start && end ? `/rentals/quote?gear_id=${id}&start_date=${start}&end_date=${end}` : null)
  const [method, setMethod] = useState('qris')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  if (!start || !end) return <Navigate to={`/gear/${id}/sewa`} replace />

  async function handlePay() {
    setError('')
    setSubmitting(true)
    try {
      const data = await apiRequest('/rentals', {
        method: 'POST',
        token,
        body: { gear_id: Number(id), start_date: start, end_date: end, payment_method: method },
      })
      updateUser((prev) => ({ ...prev, balance: data.balance }))
      setResult(data.rental)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (result) {
    const days = daysBetween(result.start_date, result.end_date)
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-4 py-10 sm:bg-neutral-50">
        <div className="flex w-full max-w-md flex-col items-center bg-white p-2 text-center sm:rounded-3xl sm:border sm:border-neutral-200 sm:p-8 sm:shadow-sm">
          <span className="flex size-24 items-center justify-center rounded-full bg-green-600 text-white">
            <CheckIcon className="size-12" />
          </span>
          <h1 className="mt-4 text-2xl font-bold">Pembayaran berhasil</h1>
          <p className="mt-2 text-neutral-600">Pengajuan sewa kamu sudah kami terima.</p>
          <p className="mt-4 w-full rounded-xl bg-brand-blue/10 p-4 text-sm text-brand-blue">
            Segera lakukan pengecekan kondisi gear melalui menu Aktivitas saat pengambilan barang.
          </p>

          <div className="mt-5 flex w-full flex-col gap-2 rounded-xl bg-neutral-100 p-4 text-left">
            <p className="font-semibold">{result.gear_name}</p>
            <InfoRow label="Pickup" value={formatLongDate(result.start_date)} />
            <InfoRow label="Return" value={formatLongDate(result.end_date)} />
            <InfoRow label="Durasi" value={`${days} hari`} />
            <InfoRow label="Metode" value={METHOD_LABEL[result.payment_method] ?? '-'} />
            <InfoRow label="Total" value={formatRupiah(result.total_amount)} />
          </div>

          <Link
            to="/beranda"
            className="mt-6 w-full rounded-xl bg-brand-yellow py-3.5 text-lg font-semibold text-black hover:brightness-95"
          >
            Kembali ke beranda
          </Link>
          <Link to="/aktivitas" className="mt-3 text-sm font-medium text-brand-blue">
            Lihat aktivitas
          </Link>
        </div>
      </div>
    )
  }

  // Deposit selalu diambil dari Saldo GearHub, apa pun metode pembayarannya.
  const depositTooLow = quote ? user.balance < quote.deposit_amount : false
  const walletTooLow = quote ? user.balance < quote.total_amount : false
  const methods = [
    {
      value: 'wallet',
      label: 'Saldo GearHub',
      sub: walletTooLow ? 'Saldo tidak cukup' : formatRupiah(user.balance),
      disabled: walletTooLow,
    },
    {
      value: 'qris',
      label: 'QRIS',
      sub: depositTooLow ? 'Saldo kurang untuk deposit' : 'Gopay / OVO / Dana',
      disabled: depositTooLow,
    },
    {
      value: 'virtual_account',
      label: 'Virtual Account',
      sub: depositTooLow ? 'Saldo kurang untuk deposit' : 'BCA / Mandiri / BRI',
      disabled: depositTooLow,
    },
  ]
  const selectedBlocked = methods.find((m) => m.value === method)?.disabled ?? false

  const payBar = (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between lg:border-t lg:border-neutral-200 lg:pt-3">
        <span className="text-lg font-semibold">Total</span>
        <span className="text-2xl font-bold">{quote ? formatRupiah(quote.total_amount) : '-'}</span>
      </div>
      {quote && (
        <p className="text-xs text-neutral-600 lg:hidden">
          {method === 'wallet'
            ? 'Dibayar dari Saldo GearHub'
            : `${formatRupiah(quote.rental_price + quote.service_fee)} via ${METHOD_LABEL[method]} \u00b7 deposit ${formatRupiah(quote.deposit_amount)} dari Saldo GearHub`}
        </p>
      )}
      <button
        type="button"
        onClick={handlePay}
        disabled={!quote || submitting || selectedBlocked}
        className="w-full rounded-xl bg-brand-yellow py-3.5 text-lg font-semibold text-black hover:brightness-95 disabled:opacity-50"
      >
        {submitting ? 'Memproses pembayaran...' : 'Bayar'}
      </button>
    </div>
  )

  const summary = (
    <section className="flex flex-col gap-3 sm:rounded-2xl sm:border sm:border-neutral-200 sm:bg-white sm:p-5">
      <h2 className="hidden text-lg font-bold lg:block">Rincian pembayaran</h2>
      {quote ? (
        <div className="hidden lg:block">
          {method === 'wallet' ? (
            <Row label="Dari Saldo GearHub" value={formatRupiah(quote.total_amount)} />
          ) : (
            <>
              <Row
                label={`Sewa + biaya layanan (${METHOD_LABEL[method]})`}
                value={formatRupiah(quote.rental_price + quote.service_fee)}
              />
              <Row label="Deposit (dari Saldo GearHub)" value={formatRupiah(quote.deposit_amount)} />
            </>
          )}
        </div>
      ) : (
        <p className="hidden text-sm text-neutral-500 lg:block">{loading ? 'Memuat...' : '-'}</p>
      )}
      <p className="text-xs leading-5 text-neutral-500">
        Deposit selalu diambil dari Saldo GearHub dan ditahan sampai sewa selesai. Deposit kembali ke
        saldo jika gear dikembalikan dalam kondisi baik dan lengkap.
      </p>

      {depositTooLow && (
        <p role="alert" className="text-sm font-medium text-red-700">
          Saldo GearHub kamu ({formatRupiah(user.balance)}) kurang dari deposit{' '}
          {formatRupiah(quote.deposit_amount)}, jadi sewa belum bisa dibayar.
        </p>
      )}
      {quoteError && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {quoteError}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      <div className="hidden lg:block">{payBar}</div>
    </section>
  )

  return (
    <FlowShell title="Pembayaran" backTo={`/gear/${id}/sewa`} aside={summary} footer={payBar} footerMobileOnly>
      <fieldset className="sm:rounded-2xl sm:border sm:border-neutral-200 sm:bg-white sm:p-5">
        <legend className="sr-only">Metode pembayaran</legend>
        <h2 className="text-lg font-bold">Metode<span className="hidden lg:inline"> pembayaran</span></h2>
        <div className="mt-3 flex flex-col gap-3">
          {methods.map((m) => {
            const selected = method === m.value
            return (
              <label
                key={m.value}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 transition lg:py-3.5 ${
                  m.disabled
                    ? 'cursor-not-allowed border-transparent bg-neutral-100 opacity-50 lg:border-neutral-200'
                    : selected
                      ? 'cursor-pointer border-brand-blue bg-brand-blue/10 ring-1 ring-brand-blue'
                      : 'cursor-pointer border-transparent bg-neutral-100 hover:border-brand-blue/50 lg:border-neutral-200 lg:bg-white'
                }`}
              >
                <span>
                  <span className="block font-semibold">{m.label}</span>
                  <span className="block text-sm text-neutral-500">{m.sub}</span>
                </span>
                <input
                  type="radio"
                  name="method"
                  value={m.value}
                  checked={selected}
                  disabled={m.disabled}
                  onChange={() => setMethod(m.value)}
                  className="size-5 accent-brand-blue"
                />
              </label>
            )
          })}
        </div>
      </fieldset>
    </FlowShell>
  )
}

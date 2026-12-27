import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FlowShell from '../components/FlowShell'
import QrScannerDialog from '../components/QrScannerDialog'
import { CheckIcon, XIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'
import { formatRupiah } from '../lib/format'
import {
  CONDITIONS,
  PIN_LENGTH,
  deductionLines,
  sanitizePin,
  settleDeposit,
} from '../lib/rentalUi'
import { parseQrPayload } from '../lib/qrScan'
import { uploadPhoto } from '../lib/uploadPhotos'
import { useApi } from '../lib/useApi'

const MAX_PHOTOS = 5

function DepositEstimate({ condition, settlement }) {
  const disputed = settlement.status === 'DISPUTED'
  const text = disputed ? 'text-red-900' : 'text-neutral-700'
  const lines = deductionLines(condition, settlement, formatRupiah)
  const refund = settlement.deposit - settlement.deduction
  const row = (label, value, strong) => (
    <div className={`flex justify-between text-sm ${disputed ? 'text-red-900' : ''}`}>
      <span>{label}</span>
      <span className={strong ? 'font-bold' : 'font-medium'}>{value}</span>
    </div>
  )

  return (
    <div className={`flex flex-col gap-1.5 rounded-2xl p-5 ${disputed ? 'bg-red-100' : 'bg-neutral-100'}`}>
      <h2 className={`text-base font-bold ${disputed ? 'text-red-900' : ''}`}>Estimasi deposit</h2>
      {row('Deposit ditahan sejak pembayaran', formatRupiah(settlement.deposit))}
      {lines.map((line) => (
        <p key={line} className={`text-xs ${text}`}>
          {line}
        </p>
      ))}
      {row('Potongan', `-${formatRupiah(settlement.deduction)}`)}
      <hr className={disputed ? 'border-red-300' : 'border-neutral-300'} />
      {row('Kembali ke Saldo GearHub', formatRupiah(refund), true)}
      {(settlement.missing.length > 0 || disputed) && (
        <p className={`text-xs ${text}`}>
          {disputed
            ? 'Status sewa akan masuk Sengketa. Pemilik akan menghubungi kamu.'
            : 'Pemilik akan menghubungi kamu terkait kelengkapan yang kurang.'}
        </p>
      )}
    </div>
  )
}

export default function ConditionCheckPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { token, updateUser } = useAuth()
  const { data: rental, loading, error: loadError } = useApi(`/rentals/${id}`)

  const fileRef = useRef(null)
  const [photos, setPhotos] = useState([])
  const [uploading, setUploading] = useState(false)
  const [unchecked, setUnchecked] = useState([])
  const [condition, setCondition] = useState('baik')
  const [notes, setNotes] = useState('')
  const [pin, setPin] = useState('')
  const [scanOpen, setScanOpen] = useState(false)
  const [qrPin, setQrPin] = useState(null) // kode dari QR yang berhasil dipindai
  const [qrError, setQrError] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null) // { wasReturn, message }

  const handleScan = useCallback(
    (raw) => {
      const scanned = parseQrPayload(raw, Number(id))
      setScanOpen(false)
      setQrError(scanned == null)
      setQrPin(scanned)
      if (scanned) setPin(scanned)
    },
    [id],
  )

  if (loading) return <p className="p-10 text-center text-neutral-600">Memuat...</p>
  if (loadError) return <p className="p-10 text-center text-red-700">{loadError}</p>

  const isReturn = rental.status === 'active'
  if (!done && rental.status !== 'pending' && !isReturn) {
    return (
      <div className="p-6">
        <p className="text-neutral-700">Cek kondisi ini sudah tidak tersedia untuk sewa tersebut.</p>
        <Link to="/aktivitas" className="mt-3 inline-block underline">
          Kembali ke Aktivitas
        </Link>
      </div>
    )
  }

  const items = rental.gear_items
  const coreItem = rental.core_item
  const missing = items.filter((name) => unchecked.includes(name))
  const settlement = settleDeposit(condition, items, missing)
  const requiresPin = !isReturn
  const canConfirm = photos.length > 0 && (!requiresPin || pin.length === PIN_LENGTH)

  async function handleFiles(event) {
    const files = Array.from(event.target.files ?? []).slice(0, MAX_PHOTOS - photos.length)
    event.target.value = ''
    if (files.length === 0) return
    setError('')
    setUploading(true)
    try {
      const urls = await Promise.all(files.map(uploadPhoto))
      setPhotos((prev) => [...prev, ...urls].slice(0, MAX_PHOTOS))
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  function toggleItem(name) {
    setUnchecked((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]))
  }

  async function handleSubmit() {
    setError('')
    setSubmitting(true)
    try {
      if (isReturn) {
        const data = await apiRequest(`/rentals/${id}/return`, {
          method: 'POST',
          token,
          body: { condition, notes, missing_items: missing, photo_urls: photos },
        })
        updateUser((prev) => ({ ...prev, balance: data.balance }))
        setDone({ wasReturn: true, message: data.message })
      } else {
        const data = await apiRequest(`/rentals/${id}/pickup`, {
          method: 'POST',
          token,
          body: { pickup_code: pin, photo_urls: photos, condition, notes, missing_items: missing },
        })
        setDone({ wasReturn: false, message: data.message })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-10">
       <div className="flex w-full max-w-md flex-col items-center rounded-3xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
        <span className="flex size-[72px] items-center justify-center rounded-full bg-green-600 text-white">
          <CheckIcon className="size-10" />
        </span>
        <h1 className="mt-6 text-2xl font-bold">
          {done.wasReturn ? 'Pengembalian berhasil dicatat' : 'Kondisi awal tercatat'}
        </h1>
        <p className="mt-3 whitespace-pre-line text-neutral-600">{done.message}</p>
        <button
          type="button"
          onClick={() => navigate('/aktivitas', { replace: true })}
          className="mt-8 h-[52px] w-full rounded-xl bg-brand-yellow text-lg font-semibold text-black"
        >
          Kembali ke Aktivitas
        </button>
       </div>
      </div>
    )
  }

  const card = 'flex flex-col gap-3 sm:rounded-2xl sm:border sm:border-neutral-200 sm:bg-white sm:p-5'

  const aside = (
    <>
      {isReturn && <DepositEstimate condition={condition} settlement={settlement} />}

      {requiresPin && (
        <section className={card}>
          <h2 className="text-base font-bold">Kode serah-terima (6 digit)</h2>
          <p className="text-xs text-neutral-600">
            Minta kode 6 digit dari pemilik saat serah-terima gear untuk membuktikan pengambilan dua
            arah.
          </p>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={pin}
            onChange={(e) => setPin(sanitizePin(e.target.value))}
            placeholder="Contoh: 482915"
            className="h-12 w-full rounded-xl border border-neutral-300 bg-white px-4 text-lg tracking-widest focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
          />
          <button
            type="button"
            onClick={() => {
              setQrError(false)
              setScanOpen(true)
            }}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 text-sm font-semibold hover:border-brand-blue hover:text-brand-blue"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M4 12h16" />
            </svg>
            {qrPin && qrPin === pin ? 'Scan ulang QR' : 'Scan QR'}
          </button>
          {qrPin && qrPin === pin && (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-green-50 px-3 py-2 text-sm font-medium text-green-800">
              <CheckIcon className="size-4" />
              QR berhasil dipindai. Kode serah-terima sudah terisi, lanjutkan dengan tombol konfirmasi di bawah.
            </p>
          )}
          {qrError && <p className="text-sm text-red-700">QR tidak cocok dengan sewa ini</p>}
        </section>
      )}
      {scanOpen && <QrScannerDialog onResult={handleScan} onClose={() => setScanOpen(false)} />}

      <section className={card}>
        <h2 className="text-base font-bold">Catatan (opsional)</h2>
        <textarea
          value={notes}
          maxLength={800}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ada sedikit goresan di bagian..."
          className="h-32 w-full resize-none rounded-xl border border-neutral-300 bg-white p-3 text-sm focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
        />
      </section>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={handleSubmit}
        disabled={!canConfirm || submitting || uploading}
        className="h-[52px] w-full rounded-xl bg-brand-yellow font-semibold text-black hover:brightness-95 disabled:opacity-60"
      >
        {submitting ? 'Menyimpan...' : isReturn ? 'Konfirmasi pengembalian' : 'Konfirmasi kondisi'}
      </button>
    </>
  )

  return (
    <FlowShell
      title="Cek kondisi"
      subtitle={
        isReturn
          ? 'Cek kelengkapan dan kondisi sebelum dikembalikan'
          : 'Pastikan kondisi gear sesuai sebelum dibawa'
      }
      backTo="/aktivitas"
      aside={aside}
    >
        <section className={card}>
          <h2 className="text-base font-bold">Foto kondisi</h2>
          <div
            role="button"
            tabIndex={0}
            onClick={() => !uploading && photos.length < MAX_PHOTOS && fileRef.current?.click()}
            onKeyDown={(e) => e.key === 'Enter' && fileRef.current?.click()}
            className="flex h-44 cursor-pointer items-center justify-center rounded-xl border border-dashed border-neutral-400 bg-neutral-50 hover:border-brand-blue"
          >
            {photos.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 text-neutral-500">
                <svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7 18a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 8.5a4.5 4.5 0 0 1 .5 9.5H7zM12 16V10M9 12.5l3-3 3 3" />
                </svg>
                <span className="text-sm font-medium">{uploading ? 'Mengunggah...' : 'Tambahkan foto'}</span>
              </div>
            ) : (
              <div className="flex h-full w-full gap-2 overflow-x-auto p-3">
                {photos.map((url) => (
                  <div key={url} className="relative aspect-square h-full shrink-0 overflow-hidden rounded-lg bg-white">
                    <img src={url} alt="" className="size-full object-cover" />
                    <button
                      type="button"
                      aria-label="Hapus foto"
                      onClick={(e) => {
                        e.stopPropagation()
                        setPhotos((prev) => prev.filter((u) => u !== url))
                      }}
                      className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white"
                    >
                      <XIcon className="size-4" />
                    </button>
                  </div>
                ))}
                {photos.length < MAX_PHOTOS && (
                  <div className="flex aspect-square h-full shrink-0 items-center justify-center rounded-lg border border-dashed border-neutral-400 text-sm text-neutral-500">
                    {uploading ? '...' : '+ Foto'}
                  </div>
                )}
              </div>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
        </section>

        <section className={card + ' !gap-1'}>
          <h2 className="text-base font-bold">Kelengkapan</h2>
          {items.length === 0 ? (
            <p className="text-sm text-neutral-600">Tidak ada data kelengkapan khusus</p>
          ) : (
            <>
              {isReturn && (
                <p className="text-xs text-neutral-600">Hapus centang pada item yang tidak dikembalikan</p>
              )}
              {items.map((name) => {
                const checked = !unchecked.includes(name)
                return (
                  <label key={name} className="flex cursor-pointer items-center gap-2.5 py-1">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(name)}
                      className="size-[18px] accent-brand-blue"
                    />
                    <span className={`text-sm ${checked ? '' : 'text-neutral-600 line-through'}`}>
                      {name === coreItem ? `${name} (item utama)` : name}
                    </span>
                  </label>
                )
              })}
            </>
          )}
        </section>

        <section className={card + ' !gap-1'}>
          <h2 className="text-base font-bold">Kondisi</h2>
          {CONDITIONS.map((opt) => (
            <label key={opt.value} className="flex cursor-pointer items-center gap-2.5 py-[3px]">
              <input
                type="radio"
                name="condition"
                checked={condition === opt.value}
                onChange={() => setCondition(opt.value)}
                className="size-4 accent-brand-blue"
              />
              <span>
                <span className="block text-sm">{opt.label}</span>
                <span className="block text-xs text-neutral-600">{opt.hint}</span>
              </span>
            </label>
          ))}
        </section>
    </FlowShell>
  )
}

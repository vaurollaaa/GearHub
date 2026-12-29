import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AlertDialog from '../components/AlertDialog'
import {
  ChevronRightIcon,
  HistoryIcon,
  SearchIcon,
  StarIcon,
  UserIcon,
} from '../components/icons'
import PageHeader from '../components/PageHeader'
import QrCode from '../components/QrCode'
import ReviewDialog from '../components/ReviewDialog'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'
import { formatRupiah } from '../lib/format'
import {
  DEPOSIT,
  DEPOSIT_LABEL,
  buildQrPayload,
  cardInfo,
  formatDateRange,
  formatPinForDisplay,
} from '../lib/rentalUi'

const TABS = [
  { key: 'all', label: 'Semua' },
  { key: 'active', label: 'Aktif' },
  { key: 'pending', label: 'Menunggu' },
  { key: 'completed', label: 'Selesai' },
  { key: 'incoming', label: 'Disewakan' },
]

const EMPTY_TITLE = {
  all: 'Belum ada aktivitas sewa',
  active: 'Belum ada sewa yang berlangsung',
  pending: 'Tidak ada sewa yang menunggu',
  completed: 'Belum ada sewa yang selesai',
  incoming: 'Gear kamu belum disewa',
}

const SEEN_KEY = 'gearhub_seen_incoming'

function readSeen() {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
  } catch {
    return []
  }
}

function writeSeen(ids) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids))
  } catch {
    // penyimpanan tidak tersedia: lencana baru saja muncul lagi
  }
}

function CameraIcon({ className = 'size-[18px]' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  )
}

function RentalCard({
  rental: r,
  isOwner,
  onOpen,
  onCondition,
  onCancel,
  onApprove,
  onDispute,
  onResolve,
  onReview,
  onShowPhotos,
  onShowDeposit,
}) {
  const [showQr, setShowQr] = useState(false)
  const info = cardInfo(r, isOwner)
  const total = isOwner ? r.income : r.total_amount
  const hasPhotos = isOwner && (r.pickup_photos.length > 0 || r.return_photos.length > 0)
  const hasNotes = Boolean(r.return_notes)
  const ownerActions = isOwner && (r.owner_review === 'PENDING' || r.owner_review === 'DISPUTED')
  const canReview = r.status === 'completed' && r.review_rating == null
  const hasInfoRow = !isOwner || hasPhotos || hasNotes
  const showFooter = !isOwner || hasNotes || hasPhotos || ownerActions || canReview

  const stop = (fn) => (e) => {
    e.stopPropagation()
    fn()
  }
  const tonalAction =
    r.status === 'pending' ? 'bg-brand-yellow text-black' : 'bg-neutral-200 text-black'

  return (
    <article
      onClick={onOpen}
      className="cursor-pointer rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm transition hover:border-brand-blue/40 hover:shadow-md sm:p-5"
    >
      <div className="flex items-center gap-2">
        <UserIcon className="size-5 shrink-0" />
        <p className="min-w-0 flex-1 truncate text-sm font-bold">
          {isOwner ? `Penyewa: ${r.renter_name ?? 'pengguna lain'}` : r.owner_name}
        </p>
        <span className={`shrink-0 text-xs font-medium ${info.statusRed ? 'text-red-700' : 'text-brand-blue'}`}>
          {info.statusLabel}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-neutral-500">{formatDateRange(r.start_date, r.end_date)}</p>

      <hr className="my-3 border-neutral-200" />

      <div className="flex items-center gap-4">
        <span className="flex size-20 shrink-0 items-center justify-center rounded-xl bg-neutral-100 sm:size-24">
          {r.gear_image && <img src={r.gear_image} alt={r.gear_name} className="size-full object-contain p-1.5" />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-center">
            <p className="line-clamp-2 flex-1 font-medium">{r.gear_name}</p>
            <ChevronRightIcon className="size-5 shrink-0" />
          </div>
          <div className="flex items-center gap-1">
            <HistoryIcon className="size-3.5 shrink-0 text-neutral-500" />
            <p className={`line-clamp-2 text-xs ${info.sublineTone}`}>{info.subline}</p>
          </div>
          <div className="flex items-center">
            <p className="flex-1 text-sm">{isOwner ? 'Pendapatan' : 'Total'}</p>
            <p className="text-sm font-bold">{formatRupiah(total)}</p>
          </div>
        </div>
      </div>

      {isOwner && r.status === 'pending' && r.pickup_code && (
        <div onClick={(e) => e.stopPropagation()}>
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-brand-yellow/40 bg-brand-yellow/20 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-bold">Kode serah-terima</p>
              <p className="text-xs opacity-85">Berikan kode ini ke penyewa saat menyerahkan gear</p>
            </div>
            <p className="shrink-0 text-xl font-bold">{formatPinForDisplay(r.pickup_code)}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            className="mt-1 rounded-full px-3 py-2 text-sm font-semibold text-brand-blue"
          >
            {showQr ? 'Sembunyikan QR' : 'Tampilkan QR'}
          </button>
          {showQr && (
            <div className="flex justify-center">
              <QrCode value={buildQrPayload(r.id, r.pickup_code)} />
            </div>
          )}
        </div>
      )}

      {showFooter && (
        <>
          <hr className="my-3 border-neutral-200" />
          {hasInfoRow && (
            <div className={`flex flex-wrap items-center gap-2 ${isOwner ? 'justify-start' : 'justify-end'}`}>
              {hasPhotos && (
                <button
                  type="button"
                  onClick={stop(onShowPhotos)}
                  className="flex h-9 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-brand-blue"
                >
                  <CameraIcon /> Foto kondisi
                </button>
              )}
              {hasNotes && (
                <button
                  type="button"
                  onClick={stop(onShowDeposit)}
                  className="h-9 rounded-full px-2 text-sm font-semibold text-brand-blue"
                >
                  Rincian deposit
                </button>
              )}
              {hasNotes && !isOwner && <span className="flex-1" />}
              {!isOwner && r.status === 'pending' && (
                <button
                  type="button"
                  onClick={stop(onCancel)}
                  className="h-9 rounded-xl border border-neutral-300 px-3.5 text-sm font-semibold text-red-700"
                >
                  Batalkan
                </button>
              )}
              {!isOwner && (
                <button
                  type="button"
                  onClick={stop(r.status === 'pending' || r.status === 'active' ? onCondition : onOpen)}
                  className={`h-9 rounded-xl px-4 text-sm font-semibold ${tonalAction}`}
                >
                  {info.actionLabel}
                </button>
              )}
            </div>
          )}
          {ownerActions && (
            <div className={`flex items-center gap-2 ${hasInfoRow ? 'mt-3' : ''}`}>
              {r.owner_review === 'PENDING' && (
                <>
                  <button
                    type="button"
                    onClick={stop(onDispute)}
                    className="h-12 flex-1 rounded-xl border border-red-300 text-sm font-semibold text-red-700"
                  >
                    Sanggah
                  </button>
                  <button
                    type="button"
                    onClick={stop(onApprove)}
                    className="h-12 flex-1 rounded-xl bg-brand-yellow text-sm font-semibold text-black"
                  >
                    Setujui
                  </button>
                </>
              )}
              {r.owner_review === 'DISPUTED' && (
                <button
                  type="button"
                  onClick={stop(onResolve)}
                  className="h-12 flex-1 rounded-xl bg-brand-yellow text-sm font-semibold text-black"
                >
                  Selesaikan
                </button>
              )}
            </div>
          )}
          {canReview && (
            <button
              type="button"
              onClick={stop(onReview)}
              className={`flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-neutral-300 text-sm font-semibold ${
                hasInfoRow || ownerActions ? 'mt-3' : ''
              }`}
            >
              <StarIcon fill="none" className="size-[18px]" />
              {isOwner ? 'Beri ulasan penyewa' : 'Beri ulasan'}
            </button>
          )}
        </>
      )}
    </article>
  )
}

function Skeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="h-4 w-1/2 rounded bg-neutral-200" />
      <div className="mt-2 h-3 w-1/3 rounded bg-neutral-200" />
      <hr className="my-3 border-neutral-200" />
      <div className="flex gap-4">
        <div className="size-20 rounded-xl bg-neutral-200" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-3/4 rounded bg-neutral-200" />
          <div className="h-3 w-1/2 rounded bg-neutral-200" />
        </div>
      </div>
    </div>
  )
}

function PhotoSection({ title, photos }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-bold">{title}</p>
      {photos.length === 0 && <p className="text-xs text-neutral-500">Belum ada foto</p>}
      {photos.map((url, i) => (
        <img
          key={url}
          src={url}
          alt={`${title}, foto ${i + 1}`}
          className="h-[180px] w-full rounded-xl bg-neutral-200 object-cover"
        />
      ))}
    </div>
  )
}

export default function ActivityPage() {
  const navigate = useNavigate()
  const { token, updateUser } = useAuth()
  const [mine, setMine] = useState(null)
  const [incoming, setIncoming] = useState(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [seen, setSeen] = useState(readSeen)
  const [busy, setBusy] = useState(false)

  const [cancelId, setCancelId] = useState(null)
  const [approve, setApprove] = useState(null) // { id, refund }
  const [disputeId, setDisputeId] = useState(null)
  const [disputeNote, setDisputeNote] = useState('')
  const [resolveId, setResolveId] = useState(null)
  const [resolveAmount, setResolveAmount] = useState(50000)
  const [resolveNote, setResolveNote] = useState('')
  const [review, setReview] = useState(null) // { id, isOwner }
  const [photosOf, setPhotosOf] = useState(null)
  const [depositOf, setDepositOf] = useState(null)

  const load = useCallback(async () => {
    try {
      const [m, i] = await Promise.all([
        apiRequest('/rentals/mine', { token }),
        apiRequest('/rentals/incoming', { token }),
      ])
      setMine(m)
      setIncoming(i)
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [token])

  useEffect(() => {
    load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [load])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(t)
  }, [toast])

  const incomingItems = incoming?.items ?? []
  const isOwnerTab = tab === 'incoming'

  // Kosongkan lencana "baru" saat tab Disewakan dibuka.
  useEffect(() => {
    if (!isOwnerTab || incomingItems.length === 0) return
    const ids = incomingItems.map((r) => r.id)
    if (ids.every((id) => seen.includes(id))) return
    const next = [...new Set([...seen, ...ids])]
    setSeen(next)
    writeSeen(next)
  }, [isOwnerTab, incomingItems, seen])

  const newIncoming = incomingItems.filter((r) => !seen.includes(r.id)).length

  const rentals = useMemo(() => {
    const source = isOwnerTab
      ? incomingItems
      : (mine ?? []).filter((r) => {
          if (tab === 'all') return true
          if (tab === 'completed') return r.status === 'completed' || r.status === 'cancelled'
          return r.status === tab
        })
    const q = query.trim().toLowerCase()
    if (!q) return source
    return source.filter(
      (r) =>
        r.gear_name.toLowerCase().includes(q) ||
        (isOwnerTab ? r.renter_name : r.owner_name).toLowerCase().includes(q),
    )
  }, [tab, mine, incomingItems, isOwnerTab, query])

  async function act(path, body, onDone) {
    if (busy) return
    setBusy(true)
    try {
      const data = await apiRequest(path, { method: 'POST', token, body })
      if (data?.balance != null) updateUser((prev) => ({ ...prev, balance: data.balance }))
      onDone(data)
      await load()
    } catch (err) {
      setToast(err.message)
    } finally {
      setBusy(false)
    }
  }
  const [searchOpen, setSearchOpen] = useState(false)

  const loading = mine === null && incoming === null && !error
  const earnings = incoming?.earnings

  return (
    <div>
      <PageHeader
        title="Aktivitas"
        subtitle="Pantau sewa yang kamu ajukan dan gear yang kamu sewakan."
        inlineAction={
          <button
            type="button"
            aria-label="Cari aktivitas"
            onClick={() => setSearchOpen((v) => !v)}
            className="flex size-10 items-center justify-center rounded-full hover:bg-neutral-100"
          >
            <SearchIcon className="size-6" />
          </button>
        }
        action={
          <div className={`${searchOpen || query ? 'flex' : 'hidden'} w-full items-center gap-2 sm:flex sm:w-72`}>
            <div className="flex h-11 flex-1 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 focus-within:border-brand-blue">
              <SearchIcon className="size-5 shrink-0 text-neutral-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari gear atau pemilik"
                aria-label="Cari aktivitas"
                className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none"
              />
            </div>
          </div>
        }
      />

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-neutral-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((t) => {
          const selected = tab === t.key
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTab(t.key)}
              className={`relative shrink-0 px-5 py-3 text-sm transition-colors ${
                selected
                  ? 'border-b-[3px] border-brand-blue font-bold text-brand-blue'
                  : 'font-medium text-neutral-500 hover:text-neutral-900'
              }`}
            >
              {t.label}
              {t.key === 'incoming' && newIncoming > 0 && (
                <span className="absolute right-0 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-medium text-white">
                  {newIncoming}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="grid items-start gap-4 pt-5 xl:grid-cols-2">
        {error && <p className="text-sm text-red-700 xl:col-span-2">{error}</p>}

        {loading && [0, 1, 2, 3].map((i) => <Skeleton key={i} />)}

        {isOwnerTab && earnings && (
          <div className="rounded-2xl bg-brand-blue p-5 text-white xl:col-span-2">
            <p className="text-sm font-medium">Pendapatan dari gear kamu</p>
            <p className="mt-1 text-2xl font-bold">{formatRupiah(earnings.received)}</p>
            <p className="mt-1 text-xs">
              {earnings.completed_count} sewa sudah cair · {formatRupiah(earnings.upcoming)} menunggu
              sewa berjalan &amp; konfirmasimu
            </p>
          </div>
        )}

        {!loading && rentals.length === 0 && (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center xl:col-span-2">
            <HistoryIcon className="size-14 text-neutral-400" />
            <p className="mt-4 text-lg font-bold">{EMPTY_TITLE[tab]}</p>
            <p className="mt-2 text-sm text-neutral-600">
              {isOwnerTab
                ? 'Saat orang lain menyewa gear kamu, sewanya muncul di sini.'
                : 'Sewa gear yang kamu butuhkan dan pantau statusnya di sini.'}
            </p>
            {!isOwnerTab && (
              <Link
                to="/pencarian"
                className="mt-5 rounded-xl bg-brand-yellow px-6 py-3 text-sm font-semibold text-black"
              >
                Cari gear
              </Link>
            )}
          </div>
        )}

        {rentals.map((r) => (
          <RentalCard
            key={`${isOwnerTab ? 'o' : 'r'}-${r.id}`}
            rental={r}
            isOwner={isOwnerTab}
            onOpen={() => navigate(`/gear/${r.gear_id}`)}
            onCondition={() => navigate(`/aktivitas/${r.id}/cek`)}
            onCancel={() => setCancelId(r.id)}
            onApprove={() => setApprove({ id: r.id, refund: r.deposit_refund_amount ?? DEPOSIT })}
            onDispute={() => {
              setDisputeNote('')
              setDisputeId(r.id)
            }}
            onResolve={() => {
              setResolveAmount(50000)
              setResolveNote('')
              setResolveId(r.id)
            }}
            onReview={() => setReview({ id: r.id, isOwner: isOwnerTab })}
            onShowPhotos={() => setPhotosOf(r)}
            onShowDeposit={() => setDepositOf(r)}
          />
        ))}
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 lg:bottom-8 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-lg bg-neutral-800 px-4 py-3 text-sm text-white shadow-lg"
        >
          {toast}
        </div>
      )}

      {cancelId != null && (
        <AlertDialog
          title="Batalkan sewa?"
          confirmLabel="Batalkan"
          confirmTone="error"
          onConfirm={() => {
            const id = cancelId
            setCancelId(null)
            act(`/rentals/${id}/cancel`, undefined, () =>
              setToast(`Sewa dibatalkan. Deposit ${formatRupiah(DEPOSIT)} dikembalikan ke Saldo GearHub.`),
            )
          }}
          dismissLabel="Kembali"
          onDismiss={() => setCancelId(null)}
        >
          Status sewa akan diubah menjadi Dibatalkan dan tanggal booking akan dilepas.
        </AlertDialog>
      )}

      {approve && (
        <AlertDialog
          title="Setujui pengembalian?"
          confirmLabel="Setujui"
          onConfirm={() => {
            const { id } = approve
            setApprove(null)
            act(`/rentals/${id}/owner-review`, { approve: true }, (d) => setToast(d.message))
          }}
          dismissLabel="Cek dulu"
          onDismiss={() => setApprove(null)}
        >
          {`Deposit ${formatRupiah(approve.refund)} dikembalikan ke penyewa${
            DEPOSIT - approve.refund > 0
              ? ` dan ${formatRupiah(DEPOSIT - approve.refund)} masuk sebagai kompensasimu`
              : ''
          }. Pendapatan sewa langsung cair ke Saldo GearHub. Keputusan ini tidak bisa dibatalkan.`}
        </AlertDialog>
      )}

      {disputeId != null && (
        <AlertDialog
          title="Sanggah laporan pengembalian?"
          confirmLabel="Sanggah"
          confirmTone="error"
          onConfirm={() => {
            const id = disputeId
            setDisputeId(null)
            act(`/rentals/${id}/owner-review`, { approve: false, note: disputeNote }, (d) =>
              setToast(d.message),
            )
          }}
          dismissLabel="Batal"
          onDismiss={() => setDisputeId(null)}
        >
          <p>Deposit penyewa akan ditandai sengketa. Jelaskan kondisi gear yang kamu terima.</p>
          <input
            type="text"
            value={disputeNote}
            maxLength={500}
            onChange={(e) => setDisputeNote(e.target.value)}
            placeholder="Contoh: lensa tergores, tutup lensa hilang"
            className="mt-3 w-full rounded-xl border border-neutral-400 px-3 py-3 focus:border-brand-blue focus:outline-none"
          />
        </AlertDialog>
      )}

      {resolveId != null && (
        <AlertDialog
          title="Selesaikan sengketa deposit"
          confirmLabel="Selesaikan"
          onConfirm={() => {
            const id = resolveId
            setResolveId(null)
            act(`/rentals/${id}/resolve`, { refund_amount: resolveAmount, note: resolveNote }, (d) =>
              setToast(d.message),
            )
          }}
          dismissLabel="Batal"
          onDismiss={() => setResolveId(null)}
        >
          <p>Pilih nominal deposit yang dikembalikan ke penyewa sesuai kesepakatan akhir.</p>
          <div className="mt-3 flex flex-col gap-2.5">
            {[
              [100000, `Kembalikan penuh (${formatRupiah(100000)})`],
              [50000, `Kembalikan sebagian (${formatRupiah(50000)})`],
              [0, `Tahan deposit penuh (${formatRupiah(0)})`],
            ].map(([amount, label]) => {
              const selected = resolveAmount === amount
              return (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setResolveAmount(amount)}
                  className={`rounded-lg px-3 py-2.5 text-left text-sm ${
                    selected
                      ? 'border border-brand-yellow bg-brand-yellow/25 font-bold'
                      : 'bg-neutral-100'
                  }`}
                >
                  {label}
                </button>
              )
            })}
          </div>
          <input
            type="text"
            value={resolveNote}
            maxLength={500}
            onChange={(e) => setResolveNote(e.target.value)}
            placeholder="Catatan penyelesaian (opsional)"
            className="mt-3 w-full rounded-xl border border-neutral-400 px-3 py-3 focus:border-brand-blue focus:outline-none"
          />
        </AlertDialog>
      )}

      {review && (
        <ReviewDialog
          isOwnerReview={review.isOwner}
          submitting={busy}
          onDismiss={() => setReview(null)}
          onSubmit={(rating, body) => {
            const { id } = review
            setReview(null)
            act(`/rentals/${id}/review`, { rating, comment: body }, () =>
              setToast('Terima kasih, ulasan kamu sudah terkirim.'),
            )
          }}
        />
      )}

      {photosOf && (
        <AlertDialog title="Foto kondisi" confirmLabel="Tutup" onConfirm={() => setPhotosOf(null)} onDismiss={() => setPhotosOf(null)}>
          <div className="flex flex-col gap-4">
            <PhotoSection title="Saat diambil" photos={photosOf.pickup_photos} />
            <PhotoSection title="Saat dikembalikan" photos={photosOf.return_photos} />
          </div>
        </AlertDialog>
      )}

      {depositOf && (
        <AlertDialog
          title={DEPOSIT_LABEL[depositOf.deposit_status] ?? 'Rincian deposit'}
          confirmLabel="Tutup"
          onConfirm={() => setDepositOf(null)}
          onDismiss={() => setDepositOf(null)}
        >
          <div className="flex flex-col gap-1">
            {depositOf.return_notes
              .split(/\.\s+|\n+/)
              .map((line) => line.trim().replace(/\.$/, ''))
              .filter(Boolean)
              .map((line, i) => (
                <p key={i}>{line}</p>
              ))}
          </div>
        </AlertDialog>
      )}
    </div>
  )
}

import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { formatRupiah } from '../lib/format'
import { useApi } from '../lib/useApi'

const TYPE_LABEL = {
  OPENING_BALANCE: 'Saldo awal',
  RENTAL_PAYMENT: 'Pembayaran sewa',
  DEPOSIT_HOLD: 'Deposit ditahan',
  DEPOSIT_REFUND: 'Deposit dikembalikan',
  OWNER_PAYOUT: 'Pendapatan sewa',
  DAMAGE_COMPENSATION: 'Deposit diterima (kompensasi)',
  ADJUSTMENT: 'Penyesuaian saldo',
}

function formatDateTime(value) {
  return new Date(value).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function WalletPage() {
  const { data, loading, error } = useApi('/wallet')

  if (loading) return <p className="py-10 text-center text-neutral-600">Memuat...</p>
  if (error) {
    return (
      <div className="py-10">
        <p className="text-red-700">{error}</p>
        <Link to="/profil" className="mt-4 inline-block underline">
          Kembali
        </Link>
      </div>
    )
  }

  return (
    <div>
      <PageHeader title="Saldo GearHub" back={{ to: '/profil', label: 'Kembali ke profil' }} />

      <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="rounded-3xl bg-brand-blue p-6 text-white lg:sticky lg:top-8">
          <p className="text-sm opacity-90">Saldo tersedia</p>
          <p className="mt-1 text-4xl font-bold">{formatRupiah(data.balance)}</p>
          {data.held_deposit > 0 && (
            <p className="mt-4 rounded-xl bg-white/15 px-3 py-2 text-sm">
              Deposit sedang ditahan: <span className="font-semibold">{formatRupiah(data.held_deposit)}</span>
            </p>
          )}
        </div>

        <section>
          <h2 className="mb-3 text-lg font-bold">Riwayat saldo</h2>
          {data.entries.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-neutral-300 bg-white px-4 py-10 text-center text-neutral-600">
              Belum ada transaksi saldo.
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
              {data.entries.map((entry) => {
                const incoming = entry.amount > 0
                return (
                  <li key={entry.id} className="flex items-start justify-between gap-4 px-4 py-3.5 sm:px-5">
                    <div className="min-w-0">
                      <p className="font-medium">{TYPE_LABEL[entry.entry_type] ?? entry.entry_type}</p>
                      {entry.note && <p className="mt-0.5 text-sm text-neutral-700">{entry.note}</p>}
                      <p className="mt-0.5 text-xs text-neutral-500">{formatDateTime(entry.created_at)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={`font-semibold ${incoming ? 'text-green-700' : 'text-red-700'}`}>
                        {incoming ? '+' : '-'}
                        {formatRupiah(Math.abs(entry.amount))}
                      </p>
                      <p className="mt-0.5 text-xs text-neutral-500">Saldo {formatRupiah(entry.balance_after)}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

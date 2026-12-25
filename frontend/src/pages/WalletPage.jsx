import { Link } from 'react-router-dom'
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

  if (loading) return <p className="p-6 text-neutral-600">Memuat...</p>
  if (error) {
    return (
      <div className="p-6">
        <p className="text-red-700">{error}</p>
        <Link to="/profil" className="mt-4 inline-block underline">
          Kembali
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl px-5 py-8">
      <Link to="/profil" className="text-sm text-neutral-700 underline">
        Kembali ke profil
      </Link>
      <h1 className="mt-3 border-b border-neutral-200 pb-4 text-2xl font-bold">Saldo GearHub</h1>

      <div className="mt-6 rounded-2xl bg-brand-blue p-5 text-white">
        <p className="text-sm opacity-90">Saldo tersedia</p>
        <p className="mt-1 text-3xl font-bold">{formatRupiah(data.balance)}</p>
        {data.held_deposit > 0 && (
          <p className="mt-3 text-sm opacity-90">
            Deposit sedang ditahan: {formatRupiah(data.held_deposit)}
          </p>
        )}
      </div>

      <h2 className="mt-8 text-lg font-semibold">Riwayat saldo</h2>
      {data.entries.length === 0 ? (
        <p className="mt-3 text-neutral-600">Belum ada transaksi saldo.</p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-200 rounded-2xl bg-neutral-100 px-4">
          {data.entries.map((entry) => {
            const incoming = entry.amount > 0
            return (
              <li key={entry.id} className="flex items-start justify-between gap-4 py-3.5">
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
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Saldo {formatRupiah(entry.balance_after)}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

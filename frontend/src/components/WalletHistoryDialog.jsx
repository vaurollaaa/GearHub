import BottomSheet from './BottomSheet'
import { formatRupiah } from '../lib/format'
import { useApi } from '../lib/useApi'
import { TYPE_LABEL, formatDateTime } from '../lib/walletUi'

// "Riwayat Saldo GearHub" sebagai dialog (seperti di Profil Android).
export default function WalletHistoryDialog({ onClose }) {
  const { data, loading, error } = useApi('/wallet')

  return (
    <BottomSheet
      title="Riwayat Saldo GearHub"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="h-12 w-full rounded-xl border border-neutral-300 font-semibold hover:bg-neutral-50"
        >
          Tutup
        </button>
      }
    >
      {data && <p className="text-sm font-bold">Saldo saat ini: {formatRupiah(data.balance)}</p>}
      {data?.held_deposit > 0 && (
        <p className="mt-1 text-xs text-neutral-600">
          Deposit sedang ditahan: {formatRupiah(data.held_deposit)}
        </p>
      )}

      {loading && <p className="mt-3 text-sm text-neutral-600">Memuat riwayat transaksi...</p>}
      {error && <p className="mt-3 text-sm text-neutral-600">{error}</p>}
      {data && data.entries.length === 0 && (
        <p className="mt-3 text-sm text-neutral-600">Belum ada catatan transaksi.</p>
      )}
      {data && data.entries.length > 0 && (
        <ul className="mt-3 divide-y divide-neutral-100">
          {data.entries.map((entry) => {
            const incoming = entry.amount >= 0
            return (
              <li key={entry.id} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{TYPE_LABEL[entry.entry_type] ?? entry.entry_type}</p>
                  {entry.note && <p className="mt-0.5 text-xs text-neutral-600">{entry.note}</p>}
                  <p className="mt-0.5 text-xs text-neutral-400">{formatDateTime(entry.created_at)}</p>
                </div>
                <p className={`shrink-0 text-sm font-bold ${incoming ? 'text-green-700' : 'text-red-700'}`}>
                  {incoming ? '+' : '-'}
                  {formatRupiah(Math.abs(entry.amount))}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </BottomSheet>
  )
}

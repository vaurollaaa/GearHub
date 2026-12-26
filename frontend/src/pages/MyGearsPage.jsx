import { Link } from 'react-router-dom'
import GearCard from '../components/GearCard'
import { BoxIcon, PlusIcon } from '../components/icons'
import PageHeader from '../components/PageHeader'
import { useApi } from '../lib/useApi'

export default function MyGearsPage() {
  const { data: gears, loading, error } = useApi('/gears/mine')

  return (
    <div>
      <PageHeader
        title="Gear saya"
        subtitle="Semua gear yang kamu sewakan."
        back={{ to: '/profil', label: 'Kembali ke profil' }}
        action={
          <Link
            to="/tambah-gear"
            className="flex items-center gap-2 rounded-xl bg-brand-yellow px-5 py-2.5 font-semibold text-black hover:brightness-95"
          >
            <PlusIcon className="size-5" />
            Tambah gear
          </Link>
        }
      />

      {loading && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[250px] animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100" />
          ))}
        </div>
      )}
      {error && <p className="text-red-700">{error}</p>}
      {gears && gears.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center">
          <BoxIcon className="size-14 text-neutral-400" />
          <p className="mt-4 text-lg font-bold">Belum ada gear</p>
          <p className="mt-2 text-sm text-neutral-600">
            Kamu belum menyewakan gear apa pun. Tekan Tambah gear untuk memulai.
          </p>
        </div>
      )}
      {gears && gears.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {gears.map((gear) => (
            <GearCard key={gear.id} gear={gear} className="h-full" />
          ))}
        </div>
      )}
    </div>
  )
}

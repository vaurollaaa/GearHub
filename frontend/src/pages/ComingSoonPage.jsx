import PageHeader from '../components/PageHeader'

export default function ComingSoonPage({ title }) {
  return (
    <div>
      <PageHeader title={title} back={{ to: '/profil', label: 'Kembali ke profil' }} />
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-20 text-center">
        <p className="text-lg font-bold">Segera hadir</p>
        <p className="mt-2 text-neutral-600">Halaman ini sedang dikerjakan.</p>
      </div>
    </div>
  )
}

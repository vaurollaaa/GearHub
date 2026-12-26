import { ChevronDownIcon } from '../components/icons'
import PageHeader from '../components/PageHeader'

const FAQS = [
  {
    q: 'Siapa yang bisa memakai GearHub?',
    a: 'Mahasiswa dengan email kampus (berakhiran .ac.id). Untuk menyewa atau menyewakan gear, akunmu harus sudah terverifikasi KTM.',
  },
  {
    q: 'Kenapa harus verifikasi KTM?',
    a: 'Supaya penyewa dan pemilik gear sama-sama mahasiswa yang identitasnya jelas, sehingga transaksi lebih aman dan saling percaya.',
  },
  {
    q: 'Bagaimana cara menyewa gear?',
    a: 'Cari gear di Beranda atau Pencarian, buka detailnya, lalu pilih Ajukan sewa. Tentukan tanggal, lakukan pembayaran, dan ambil gear di lokasi pemilik.',
  },
  {
    q: 'Apa itu deposit?',
    a: 'Uang jaminan yang dibayar bersama biaya sewa. Deposit dikembalikan setelah gear kembali dalam kondisi baik.',
  },
  {
    q: 'Bagaimana cara menyewakan gear sendiri?',
    a: 'Setelah akunmu terverifikasi, buka Tambah gear, isi data dan foto gear, lalu tentukan harga sewa per hari serta lokasi pengambilan.',
  },
  {
    q: 'Apakah verifikasi dan pembayaran di sini asli?',
    a: 'Tidak. GearHub adalah proyek portofolio. Verifikasi KTM dan pembayaran (QRIS, Virtual Account, Saldo GearHub) hanya simulasi, dan tidak ada uang sungguhan yang berpindah. Gunakan KTM contoh (dummy), bukan KTM aslimu.',
  },
]

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Bantuan & FAQ"
        subtitle="Jawaban untuk pertanyaan yang paling sering ditanyakan."
        back={{ to: '/profil', label: 'Kembali ke profil' }}
      />

      <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
        {FAQS.map(({ q, a }) => (
          <details key={q} className="group px-5 py-4 open:bg-neutral-50">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDownIcon className="size-5 shrink-0 text-neutral-500 transition group-open:rotate-180" />
            </summary>
            <p className="mt-2 leading-7 text-neutral-700">{a}</p>
          </details>
        ))}
      </div>
    </div>
  )
}

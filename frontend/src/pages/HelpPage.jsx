import { ChevronDownIcon } from '../components/icons'
import PageHeader from '../components/PageHeader'
import { FAQS } from '../lib/faqs'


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

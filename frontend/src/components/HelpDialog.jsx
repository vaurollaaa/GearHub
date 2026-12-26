import BottomSheet from './BottomSheet'
import { ChevronDownIcon } from './icons'
import { FAQS } from '../lib/faqs'

// "Bantuan & FAQ" sebagai dialog (seperti di Profil Android).
export default function HelpDialog({ onClose }) {
  return (
    <BottomSheet
      title="Bantuan & FAQ"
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
      <div className="divide-y divide-neutral-100">
        {FAQS.map(({ q, a }) => (
          <details key={q} className="group py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDownIcon className="size-5 shrink-0 text-neutral-500 transition group-open:rotate-180" />
            </summary>
            <p className="mt-2 text-sm leading-6 text-neutral-700">{a}</p>
          </details>
        ))}
      </div>
    </BottomSheet>
  )
}

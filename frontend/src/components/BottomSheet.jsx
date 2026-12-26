import { useEffect } from 'react'
import { XIcon } from './icons'

// HP: lembar dari bawah (seperti ModalBottomSheet di Android). Layar lebar: dialog di tengah.
export default function BottomSheet({ title, onClose, action, children, footer }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-t-[28px] bg-white shadow-xl sm:rounded-3xl"
      >
        <div className="mx-auto mt-3 h-1 w-8 rounded-full bg-neutral-300 sm:hidden" />
        <div className="flex items-center gap-2 px-6 pb-2 pt-3 sm:pt-6">
          <h2 className="flex-1 text-xl font-bold">{title}</h2>
          {action}
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="hidden size-9 items-center justify-center rounded-full hover:bg-neutral-100 sm:flex"
          >
            <XIcon className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 pb-4">{children}</div>
        {footer && <div className="px-6 pb-5 pt-2">{footer}</div>}
      </div>
    </div>
  )
}

import { useEffect } from 'react'

// Dialog gaya Material 3 seperti AlertDialog di Android: judul, isi, tombol teks di kanan bawah.
export default function AlertDialog({ title, children, confirmLabel, onConfirm, confirmTone, dismissLabel, onDismiss, confirmDisabled }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onDismiss?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDismiss])

  const confirmColor = confirmTone === 'error' ? 'text-red-700' : 'text-brand-blue'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-[28px] bg-white p-6 shadow-xl"
      >
        <h2 className="text-2xl">{title}</h2>
        <div className="mt-4 text-sm text-neutral-700">{children}</div>
        <div className="mt-6 flex justify-end gap-2">
          {dismissLabel && (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-full px-3 py-2 text-sm font-semibold text-brand-blue"
            >
              {dismissLabel}
            </button>
          )}
          {confirmLabel && (
            <button
              type="button"
              onClick={onConfirm}
              disabled={confirmDisabled}
              className={`rounded-full px-3 py-2 text-sm font-semibold disabled:opacity-40 ${confirmColor}`}
            >
              {confirmLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

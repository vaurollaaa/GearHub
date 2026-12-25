import { useState } from 'react'
import { StarIcon } from './icons'
import AlertDialog from './AlertDialog'

const MAX_BODY = 500

// Bintang + teks. Teks wajib untuk rating 3 ke bawah (ReviewDialog.kt di Android).
export default function ReviewDialog({ isOwnerReview, onDismiss, onSubmit, submitting }) {
  const [rating, setRating] = useState(0)
  const [body, setBody] = useState('')
  const bodyRequired = rating >= 1 && rating <= 3
  const submittable = rating >= 1 && (!bodyRequired || body.trim() !== '')

  return (
    <AlertDialog
      title={isOwnerReview ? 'Ulas penyewa' : 'Ulas gear ini'}
      confirmLabel="Kirim"
      confirmDisabled={!submittable || submitting}
      onConfirm={() => onSubmit(rating, body.trim())}
      dismissLabel="Batal"
      onDismiss={onDismiss}
    >
      <p>
        {isOwnerReview
          ? 'Bagaimana pengalaman kamu dengan penyewa ini?'
          : 'Bagaimana kondisi gear dan pengalaman sewanya?'}
      </p>
      <div className="mt-3 flex justify-center" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} bintang`}
            onClick={() => setRating(n)}
            className="p-1"
          >
            <StarIcon
              className={`size-8 ${n <= rating ? 'text-brand-yellow' : 'text-neutral-300'}`}
            />
          </button>
        ))}
      </div>
      <label className="mt-3 block text-xs text-neutral-600" htmlFor="review-body">
        {bodyRequired ? 'Ceritakan alasannya (wajib)' : 'Ulasan (opsional)'}
      </label>
      <textarea
        id="review-body"
        rows={3}
        maxLength={MAX_BODY}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        className={`mt-1 w-full rounded-xl border p-3 text-sm focus:outline-none ${
          bodyRequired && body.trim() === ''
            ? 'border-red-600'
            : 'border-neutral-400 focus:border-brand-blue'
        }`}
      />
      <p className="text-right text-xs text-neutral-500">
        {body.length}/{MAX_BODY}
      </p>
    </AlertDialog>
  )
}

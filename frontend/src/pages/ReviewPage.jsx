import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftIcon, CheckIcon, StarIcon } from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'
import { useApi } from '../lib/useApi'

const LABELS = ['Buruk', 'Kurang', 'Cukup', 'Bagus', 'Sangat bagus']

export default function ReviewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { token } = useAuth()
  const { data: rental, loading, error: loadError } = useApi(`/rentals/${id}`)

  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  if (loading) return <p className="p-6 text-neutral-600">Memuat...</p>
  if (loadError) return <p className="p-6 text-red-700">{loadError}</p>

  if (!done && (rental.status !== 'completed' || rental.review_rating != null)) {
    return (
      <div className="p-6">
        <p className="text-neutral-700">
          {rental.review_rating != null
            ? 'Kamu sudah memberi ulasan untuk sewa ini.'
            : 'Ulasan hanya bisa diberikan setelah sewa selesai.'}
        </p>
        <Link to="/aktivitas" className="mt-3 inline-block underline">
          Kembali ke Aktivitas
        </Link>
      </div>
    )
  }

  async function handleSubmit() {
    setError('')
    if (rating === 0) {
      setError('Pilih jumlah bintang dulu')
      return
    }
    setSubmitting(true)
    try {
      await apiRequest(`/rentals/${id}/review`, {
        method: 'POST',
        token,
        body: { rating, comment },
      })
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-5 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-green-600 text-white">
          <CheckIcon className="size-8" />
        </span>
        <h1 className="mt-4 text-2xl font-bold">Terima kasih atas ulasanmu</h1>
        <p className="mt-2 text-neutral-700">
          Ulasanmu membantu penyewa lain memilih gear dengan lebih yakin.
        </p>
        <button
          type="button"
          onClick={() => navigate('/aktivitas', { replace: true })}
          className="mt-6 w-full rounded-2xl bg-brand-yellow py-3.5 text-lg font-semibold text-black"
        >
          Kembali ke Aktivitas
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col px-5 pb-8 pt-6">
      <header className="flex items-center gap-3 border-b border-neutral-200 pb-4">
        <Link
          to="/aktivitas"
          aria-label="Kembali"
          className="flex size-10 items-center justify-center rounded-full hover:bg-neutral-100"
        >
          <ArrowLeftIcon />
        </Link>
        <h1 className="text-2xl font-bold">Beri ulasan</h1>
      </header>

      <div className="mt-5 flex items-center gap-4">
        <span className="flex size-20 shrink-0 items-center justify-center rounded-xl bg-neutral-200">
          {rental.gear_image && (
            <img src={rental.gear_image} alt="" className="size-full object-contain p-2" />
          )}
        </span>
        <div>
          <p className="font-semibold">{rental.gear_name}</p>
          <p className="text-sm text-neutral-600">Pemilik: {rental.owner_name}</p>
        </div>
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Bagaimana pengalamanmu?</h2>
        <div className="mt-3 flex gap-1" role="radiogroup" aria-label="Rating">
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
                className={`size-10 ${n <= rating ? 'text-brand-yellow' : 'text-neutral-300'}`}
              />
            </button>
          ))}
        </div>
        <p className="mt-1 h-5 text-sm text-neutral-600">{rating > 0 ? LABELS[rating - 1] : ''}</p>
      </section>

      <section className="mt-6">
        <label htmlFor="comment" className="text-lg font-semibold">
          Komentar <span className="text-sm font-normal text-neutral-500">(opsional)</span>
        </label>
        <textarea
          id="comment"
          rows={4}
          maxLength={500}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Ceritakan kondisi gear dan pengalaman sewamu"
          className="mt-2 w-full rounded-lg border border-neutral-300 p-3 text-sm focus:border-brand-blue focus:outline-none"
        />
        <p className="mt-1 text-right text-xs text-neutral-500">{comment.length}/500</p>
      </section>

      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      <div className="mt-auto pt-8">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full rounded-2xl bg-brand-yellow py-3.5 text-lg font-semibold text-black disabled:opacity-50"
        >
          {submitting ? 'Mengirim...' : 'Kirim ulasan'}
        </button>
      </div>
    </div>
  )
}
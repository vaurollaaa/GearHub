import { useState } from 'react'
import BottomSheet from './BottomSheet'

const inputClass =
  'mt-1 w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-base focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20'

// "Edit gear": nama, harga, lokasi, deskripsi singkat (EditGearDialog di MyGearsScreen Android).
export default function EditGearDialog({ gear, onSave, onClose }) {
  const [name, setName] = useState(gear.name)
  const [price, setPrice] = useState(String(gear.price_per_day))
  const [location, setLocation] = useState(gear.pickup_location)
  const [summary, setSummary] = useState((gear.highlights ?? []).join('\n'))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit() {
    const priceNumber = Number(price)
    if (!name.trim()) return setError('Nama gear wajib diisi')
    if (!priceNumber || priceNumber <= 0) return setError('Harga per hari harus lebih dari 0')
    if (!location.trim()) return setError('Lokasi wajib diisi')
    setSaving(true)
    setError('')
    try {
      await onSave({
        name: name.trim(),
        price_per_day: priceNumber,
        pickup_location: location.trim(),
        summary: summary.trim(),
      })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  const clear = (setter) => (e) => {
    setter(e.target.value)
    setError('')
  }

  return (
    <BottomSheet
      title="Edit gear"
      onClose={() => !saving && onClose()}
      footer={
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-12 flex-1 rounded-xl border border-neutral-300 font-semibold hover:bg-neutral-50 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="h-12 flex-1 rounded-xl bg-brand-yellow font-semibold text-black hover:brightness-95 disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pt-1">
        <div>
          <label htmlFor="eg-name" className="text-sm font-medium">Nama gear</label>
          <input id="eg-name" className={inputClass} value={name} maxLength={150} onChange={clear(setName)} />
        </div>
        <div>
          <label htmlFor="eg-price" className="text-sm font-medium">Harga per hari (Rp)</label>
          <input
            id="eg-price"
            inputMode="numeric"
            className={inputClass}
            value={price}
            onChange={(e) => {
              setPrice(e.target.value.replace(/\D/g, ''))
              setError('')
            }}
          />
        </div>
        <div>
          <label htmlFor="eg-loc" className="text-sm font-medium">Lokasi</label>
          <input id="eg-loc" className={inputClass} value={location} maxLength={200} onChange={clear(setLocation)} />
        </div>
        <div>
          <label htmlFor="eg-sum" className="text-sm font-medium">Deskripsi singkat</label>
          <textarea
            id="eg-sum"
            rows={4}
            className={`${inputClass} resize-y`}
            value={summary}
            maxLength={2000}
            onChange={clear(setSummary)}
          />
          <p className="mt-1 text-xs text-neutral-500">Satu poin per baris.</p>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
    </BottomSheet>
  )
}

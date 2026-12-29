import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FormField from '../components/FormField'
import BottomSheet from '../components/BottomSheet'
import FlowShell from '../components/FlowShell'
import { ChevronDownIcon, PinIcon, PlusIcon, XIcon } from '../components/icons'
import MultiPhotoPicker from '../components/MultiPhotoPicker'
import Stepper from '../components/Stepper'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'
import { CATEGORIES } from '../lib/categories'
import { formatDateRange, formatRupiah, todayISO } from '../lib/format'
import { requestGps } from '../lib/locationPref'
import { AREA_NAMES, nearestArea } from '../lib/serviceAreas'

const STEPS = ['Informasi gear', 'Detail gear', 'Harga', 'Review']
const CONDITIONS = [
  { value: 'sangat_baik', label: 'Sangat baik' },
  { value: 'baik', label: 'Baik' },
]
const MIN_PRICE = 10_000
const MAX_PRICE = 1_000_000

const newId = () => crypto.randomUUID()

function updateRow(setRows, id, key, value) {
  setRows((rows) => rows.map((row) => (row.id === id ? { ...row, [key]: value } : row)))
}

function removeRow(setRows, id) {
  setRows((rows) => rows.filter((row) => row.id !== id))
}

const smallInput =
  'min-w-0 flex-1 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-black placeholder:text-neutral-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20'

function SectionTitle({ children }) {
  return <h2 className="text-lg font-semibold text-black">{children}</h2>
}

function ReviewBox({ children }) {
  return (
    <div className="mt-2 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm">{children}</div>
  )
}

function ReviewRow({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-0.5">
      <span className="text-neutral-500">{label}</span>
      <span className="text-right font-medium text-black">{value}</span>
    </div>
  )
}

export default function AddGearPage() {
  const { token } = useAuth()
  const navigate = useNavigate()
  const today = todayISO()

  const [step, setStep] = useState(1)
  const [photos, setPhotos] = useState([])
  const [form, setForm] = useState({
    name: '',
    category: '',
    summary: '',
    condition: '',
    price: '',
    availableFrom: '',
    availableUntil: '',
    location: '',
  })
  const [specs, setSpecs] = useState(() => [{ id: newId(), name: '', value: '' }])
  const [items, setItems] = useState(() => [{ id: newId(), name: '' }])
  const [showAllSummary, setShowAllSummary] = useState(false)
  const [coords, setCoords] = useState(null) // { point: [lat, lng], accuracy }
  const [capturing, setCapturing] = useState(false)
  const [captureError, setCaptureError] = useState('')
  const [areaPicker, setAreaPicker] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const setField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))

  const cleanSpecs = specs
    .map((s) => ({ name: s.name.trim(), value: s.value.trim() }))
    .filter((s) => s.name || s.value)
  const cleanItems = items.map((i) => i.name.trim()).filter(Boolean)
  const summaryLines = form.summary
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  function validateStep(n) {
    if (n === 1) {
      if (photos.length === 0) return 'Minimal 1 foto wajib diupload'
      if (photos.some((p) => p.uploading)) return 'Tunggu sampai semua foto selesai diunggah.'
      const name = form.name.trim()
      if (!name) return 'Nama gear wajib diisi'
      if (name.length < 3) return 'Nama gear minimal 3 karakter'
      if (!form.category) return 'Kategori wajib dipilih'
      const summary = form.summary.trim()
      if (!summary) return 'Deskripsi wajib diisi'
      if (summary.length < 10) return 'Deskripsi minimal 10 karakter'
    }
    if (n === 2) {
      if (specs.length === 0) return 'Minimal 1 spesifikasi wajib diisi'
      if (specs.some((s) => !s.name.trim() || !s.value.trim())) {
        return 'Nama dan deskripsi setiap spesifikasi wajib diisi'
      }
      if (items.length === 0) return 'Minimal 1 kelengkapan wajib diisi'
      if (items.some((i) => !i.name.trim())) return 'Nama item kelengkapan wajib diisi'
      if (!form.condition) return 'Kondisi wajib dipilih'
    }
    if (n === 3) {
      const price = Number(form.price)
      if (!form.price) return 'Harga sewa wajib diisi'
      if (price < MIN_PRICE || price > MAX_PRICE) {
        return `Harga antara ${formatRupiah(MIN_PRICE)} sampai ${formatRupiah(MAX_PRICE)}`
      }
      if (!form.availableFrom) return 'Tanggal mulai wajib diisi'
      if (!form.availableUntil) return 'Tanggal akhir wajib diisi'
      if (form.availableFrom < today) return 'Tanggal mulai tidak boleh di masa lalu'
      if (form.availableUntil < form.availableFrom) return 'Tanggal akhir sebelum mulai'
      if (!form.location) return 'Lokasi pengambilan wajib dipilih'
    }
    return ''
  }

  function goNext() {
    const message = validateStep(step)
    if (message) {
      setError(message)
      return
    }
    setError('')
    setStep(step + 1)
  }

  function goBack() {
    setError('')
    if (step > 1) setStep(step - 1)
    else navigate('/profil')
  }

  async function handleSubmit() {
    for (const n of [1, 2, 3]) {
      const message = validateStep(n)
      if (message) {
        setError(message)
        setStep(n)
        return
      }
    }

    setError('')
    setSubmitting(true)
    try {
      const data = await apiRequest('/gears', {
        method: 'POST',
        token,
        body: {
          name: form.name.trim(),
          category: form.category,
          summary: summaryLines.join('\n'),
          condition: form.condition,
          price_per_day: Number(form.price),
          pickup_location: form.location.trim(),
          ...(coords ? { latitude: coords.point[0], longitude: coords.point[1] } : {}),
          available_from: form.availableFrom,
          available_until: form.availableUntil,
          image_urls: photos.map((p) => p.url),
          specs: cleanSpecs,
          items: cleanItems,
        },
      })
      navigate(`/gear/${data.id}`, { replace: true })
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  function pickArea(name) {
    if (name !== form.location) setCoords(null)
    setForm((prev) => ({ ...prev, location: name }))
    setAreaPicker(false)
  }

  async function useCurrentLocation() {
    setCapturing(true)
    setCaptureError('')
    try {
      const { point, accuracy } = await requestGps()
      setCoords({ point, accuracy })
      setForm((prev) => ({ ...prev, location: nearestArea(point).name }))
    } catch (err) {
      setCaptureError(err.message)
    } finally {
      setCapturing(false)
    }
  }

  const buttonClass =
    'rounded-xl bg-brand-yellow px-8 py-3 text-base font-semibold text-black hover:brightness-95 disabled:opacity-50 max-sm:w-full'
  const addRowClass =
    'mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 py-2.5 text-sm text-neutral-500 hover:border-brand-blue hover:text-brand-blue'
  const card = 'sm:rounded-2xl sm:border sm:border-neutral-200 sm:bg-white sm:p-6'

  const previewPhoto = photos.find((p) => p.url)?.url
  const priceNumber = Number(form.price)
  const preview = (
    <>
      <div className="rounded-2xl border border-neutral-200 bg-white p-4">
        <p className="mb-3 text-sm font-semibold text-neutral-600">Pratinjau kartu</p>
        <div className="rounded-2xl border border-neutral-200 p-2.5">
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-neutral-200">
            {previewPhoto && <img src={previewPhoto} alt="" className="absolute inset-0 size-full object-contain p-3" />}
            {priceNumber > 0 && (
              <span className="absolute bottom-2 left-2 rounded-full bg-brand-blue px-2.5 py-0.5 text-xs font-semibold text-white">
                {formatRupiah(priceNumber)}/hari
              </span>
            )}
          </div>
          <p className="mt-2 px-1 text-xs text-neutral-500">{form.category || 'Kategori'}</p>
          <p className="line-clamp-2 px-1 text-sm font-semibold">{form.name || 'Nama barang'}</p>
          <p className="flex items-center gap-1 px-1 pb-1 pt-1 text-xs text-neutral-700">
            <PinIcon className="size-3.5" />
            {form.location || 'Lokasi pengambilan'}
          </p>
        </div>
      </div>
      <div className="rounded-2xl bg-brand-blue/10 p-4 text-sm text-brand-blue">
        <p className="font-semibold">Tips agar cepat disewa</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Gunakan foto terang dengan latar polos.</li>
          <li>Tulis spesifikasi dan kelengkapan selengkap mungkin.</li>
          <li>Pilih harga sesuai rata-rata kategori.</li>
        </ul>
      </div>
    </>
  )

  const visibleSummary = showAllSummary ? summaryLines : summaryLines.slice(0, 3)

  return (
    <FlowShell
      title="Tambah gear"
      subtitle={`Langkah ${step} dari ${STEPS.length}: ${STEPS[step - 1]}`}
      onBack={goBack}
      hideSubtitleOnMobile
      width="max-w-5xl"
      aside={step < 4 ? preview : null}
      footer={
        <div>
          {error && (
            <p role="alert" className="pb-2 text-sm font-medium text-red-700">
              {error}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={goBack}
              className="hidden rounded-xl border border-neutral-300 px-6 py-3 font-semibold hover:bg-neutral-50 sm:block"
            >
              {step > 1 ? 'Sebelumnya' : 'Batal'}
            </button>
            {step < 4 ? (
              <button type="button" onClick={goNext} className={buttonClass}>
                Lanjut
              </button>
            ) : (
              <button type="button" onClick={handleSubmit} disabled={submitting} className={buttonClass}>
                {submitting ? 'Menyimpan...' : 'Simpan dan tampilkan'}
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className={card}>
        <Stepper steps={STEPS} step={step} />
      </div>

      <div className={card}>
        {step === 1 && (
          <div className="flex flex-col gap-5">
            <div>
              <SectionTitle>Foto barang</SectionTitle>
              <p className="mb-3 text-sm text-neutral-600">
                Foto pertama menjadi foto utama. Maksimal 8 foto.
              </p>
              <MultiPhotoPicker photos={photos} setPhotos={setPhotos} />
            </div>
            <FormField
              id="name"
              label="Nama barang"
              placeholder="Nama barang"
              value={form.name}
              onChange={setField('name')}
              maxLength={150}
            />
            <div>
              <p className="mb-2 text-sm font-medium">Kategori</p>
              <div role="radiogroup" aria-label="Kategori" className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => {
                  const selected = form.category === c.name
                  return (
                    <button
                      key={c.name}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setForm((f) => ({ ...f, category: c.name }))}
                      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                        selected
                          ? 'border-brand-blue bg-brand-blue text-white'
                          : 'border-neutral-300 text-neutral-500 hover:border-brand-blue hover:text-brand-blue'
                      }`}
                    >
                      {c.name}
                    </button>
                  )
                })}
              </div>
            </div>
            <FormField
              id="summary"
              label="Ringkasan"
              multiline
              placeholder="Jelaskan kondisi dan kegunaan gear..."
              value={form.summary}
              onChange={setField('summary')}
              maxLength={2000}
              hint="Tulis satu poin per baris. Setiap baris tampil sebagai satu butir."
            />
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-8">
            <div className="grid gap-8">
            <section>
              <SectionTitle>Spesifikasi</SectionTitle>
              <div className="mt-2 flex gap-2 pr-8 text-sm text-neutral-500">
                <span className="flex-1">Nama spesifikasi</span>
                <span className="flex-1">Deskripsi</span>
              </div>
              <div className="mt-1 flex flex-col gap-2">
                {specs.map((spec) => (
                  <div key={spec.id} className="flex items-center gap-2">
                    <input
                      aria-label="Nama spesifikasi"
                      className={smallInput}
                      placeholder="Wireless Technology"
                      value={spec.name}
                      maxLength={100}
                      onChange={(e) => updateRow(setSpecs, spec.id, 'name', e.target.value)}
                    />
                    <input
                      aria-label="Deskripsi spesifikasi"
                      className={smallInput}
                      placeholder="Bluetooth"
                      value={spec.value}
                      maxLength={200}
                      onChange={(e) => updateRow(setSpecs, spec.id, 'value', e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => removeRow(setSpecs, spec.id)}
                      aria-label="Hapus spesifikasi"
                      className="flex size-6 shrink-0 items-center justify-center text-neutral-600"
                    >
                      <XIcon className="size-5" />
                    </button>
                  </div>
                ))}
              </div>
              {specs.length < 20 && (
                <button
                  type="button"
                  onClick={() => setSpecs((rows) => [...rows, { id: newId(), name: '', value: '' }])}
                  className={addRowClass}
                >
                  <PlusIcon className="size-4" />
                  Tambah spesifikasi
                </button>
              )}
            </section>

            <section>
              <SectionTitle>Kelengkapan</SectionTitle>
              <div className="mt-2 flex flex-col gap-2">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <input
                      aria-label="Nama kelengkapan"
                      className={smallInput}
                      placeholder="Contoh: Charging case"
                      value={item.name}
                      maxLength={150}
                      onChange={(e) => updateRow(setItems, item.id, 'name', e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => removeRow(setItems, item.id)}
                      aria-label="Hapus kelengkapan"
                      className="flex size-6 shrink-0 items-center justify-center text-neutral-600"
                    >
                      <XIcon className="size-5" />
                    </button>
                  </div>
                ))}
              </div>
              {items.length < 20 && (
                <button
                  type="button"
                  onClick={() => setItems((rows) => [...rows, { id: newId(), name: '' }])}
                  className={addRowClass}
                >
                  <PlusIcon className="size-4" />
                  Tambah item
                </button>
              )}
            </section>
            </div>

            <fieldset>
              <legend className="text-lg font-semibold text-black">Kondisi</legend>
              <div className="mt-2 flex flex-wrap gap-3">
                {CONDITIONS.map((c) => (
                  <label key={c.value} className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 px-4 py-2.5 text-sm has-[:checked]:border-brand-blue has-[:checked]:bg-brand-blue/10">
                    <input
                      type="radio"
                      name="condition"
                      value={c.value}
                      checked={form.condition === c.value}
                      onChange={setField('condition')}
                      className="size-4 accent-brand-blue"
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-6">
            <section>
              <label htmlFor="price" className="block text-lg font-semibold text-black">
                Harga
              </label>
              <div className="mt-2 flex items-center rounded-xl border border-neutral-300 bg-white px-4 focus-within:border-brand-blue focus-within:ring-2 focus-within:ring-brand-blue/20">
                <span className="text-neutral-500">Rp</span>
                <input
                  id="price"
                  inputMode="numeric"
                  placeholder="Harga"
                  value={form.price}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, price: e.target.value.replace(/\D/g, '').slice(0, 8) }))
                  }
                  className="min-w-0 flex-1 bg-transparent px-2 py-3 text-base text-black placeholder:text-neutral-400 focus:outline-none"
                />
                <span className="text-neutral-500">/hari</span>
              </div>
              <p className="mt-1 text-sm text-neutral-600">
                Rata-rata kategori {form.category || 'barang'}: Rp80rb–150rb/hari
              </p>
            </section>

            <section>
              <SectionTitle>Ketersediaan</SectionTitle>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="from" className="text-sm text-neutral-600">
                    Tanggal mulai
                  </label>
                  <input
                    id="from"
                    type="date"
                    min={today}
                    value={form.availableFrom}
                    onChange={setField('availableFrom')}
                    className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-3 text-sm focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                  />
                </div>
                <div>
                  <label htmlFor="until" className="text-sm text-neutral-600">
                    Tanggal akhir
                  </label>
                  <input
                    id="until"
                    type="date"
                    min={form.availableFrom || today}
                    value={form.availableUntil}
                    onChange={setField('availableUntil')}
                    className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-3 text-sm focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                  />
                </div>
              </div>
            </section>

            <section>
              <SectionTitle>Lokasi pengambilan</SectionTitle>
              <button
                type="button"
                onClick={() => setAreaPicker(true)}
                className="mt-2 flex w-full items-center gap-3 rounded-xl border border-neutral-300 bg-white px-4 py-3 text-left hover:border-brand-blue"
              >
                <PinIcon className="size-5 shrink-0 text-neutral-500" />
                <span className={`flex-1 ${form.location ? 'text-black' : 'text-neutral-400'}`}>
                  {form.location || 'Lokasi pengambilan'}
                </span>
                <ChevronDownIcon className="size-5 text-neutral-500" />
              </button>
              <button
                type="button"
                onClick={useCurrentLocation}
                disabled={capturing}
                className="mt-2 rounded-full px-3 py-2 text-sm font-semibold text-brand-blue hover:bg-brand-blue/10 disabled:opacity-60"
              >
                {capturing ? 'Mengambil lokasi...' : 'Gunakan lokasi saya saat ini'}
              </button>
              {coords && (
                <p className="text-sm text-neutral-600">
                  Koordinat: {coords.point[0].toFixed(5)}, {coords.point[1].toFixed(5)} (±
                  {Math.round(coords.accuracy)} m)
                </p>
              )}
              {captureError && <p className="mt-1 text-sm text-red-700">{captureError}</p>}
            </section>
          </div>
        )}

        {step === 4 && (
          <div className="flex flex-col gap-5">
            <section>
              <SectionTitle>Review</SectionTitle>
              <div className="mt-2 flex gap-3">
                <div className="grid w-24 shrink-0 grid-cols-2 gap-1">
                  {[0, 1, 2, 3].map((i) => (
                    <span
                      key={i}
                      className="aspect-square overflow-hidden rounded bg-neutral-100"
                    >
                      {photos[i] && (
                        <img src={photos[i].preview} alt="" className="size-full object-contain" />
                      )}
                    </span>
                  ))}
                </div>
                <div>
                  <p className="font-semibold text-black">{form.name.trim()}</p>
                  <p className="text-sm text-neutral-500">{form.category}</p>
                  <p className="mt-1 font-bold text-black">
                    {formatRupiah(Number(form.price) || 0)}
                    <span className="text-sm font-normal">/hari</span>
                  </p>
                </div>
              </div>
            </section>

            <section>
              <SectionTitle>Ringkasan</SectionTitle>
              <ReviewBox>
                <ul className="list-disc space-y-1 pl-4 text-neutral-700">
                  {visibleSummary.map((line, i) => (
                    <li key={`${i}-${line}`}>{line}</li>
                  ))}
                </ul>
                {summaryLines.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllSummary((v) => !v)}
                    className="mt-2 font-medium text-brand-blue"
                  >
                    {showAllSummary ? 'Lebih sedikit' : 'Selengkapnya'}
                  </button>
                )}
              </ReviewBox>
            </section>

            <section>
              <SectionTitle>Detail</SectionTitle>
              <ReviewBox>
                <ReviewRow
                  label="Ketersediaan"
                  value={formatDateRange(form.availableFrom, form.availableUntil)}
                />
                <ReviewRow label="Lokasi pengambilan" value={form.location.trim()} />
                <ReviewRow
                  label="Kondisi"
                  value={CONDITIONS.find((c) => c.value === form.condition)?.label}
                />
              </ReviewBox>
            </section>

            {cleanSpecs.length > 0 && (
              <section>
                <SectionTitle>Spesifikasi</SectionTitle>
                <ReviewBox>
                  {cleanSpecs.map((s) => (
                    <ReviewRow key={`${s.name}-${s.value}`} label={s.name} value={s.value} />
                  ))}
                </ReviewBox>
              </section>
            )}

            {cleanItems.length > 0 && (
              <section>
                <SectionTitle>Kelengkapan</SectionTitle>
                <div className="mt-2 flex flex-wrap gap-2">
                  {cleanItems.map((name, i) => (
                    <span
                      key={`${i}-${name}`}
                      className="rounded-full border border-neutral-300 bg-neutral-100 px-3 py-1 text-xs"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
      {areaPicker && (
        <BottomSheet title="Pilih lokasi pengambilan" onClose={() => setAreaPicker(false)}>
          <ul className="flex flex-col">
            {AREA_NAMES.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => pickArea(name)}
                  className="flex w-full items-center gap-3 py-3 text-left"
                >
                  <PinIcon className="size-5 shrink-0 text-neutral-500" />
                  <span className={`flex-1 ${form.location === name ? 'font-bold' : ''}`}>{name}</span>
                  {form.location === name && (
                    <span className="text-sm font-semibold text-brand-blue">Dipilih</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </BottomSheet>
      )}
    </FlowShell>
  )
}

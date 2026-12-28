import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FormField from '../components/FormField'
import FlowShell from '../components/FlowShell'
import { CheckIcon, IdCardIcon, UserIcon } from '../components/icons'
import PhotoPicker from '../components/PhotoPicker'
import Stepper from '../components/Stepper'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'
import { CAMPUSES } from '../lib/campuses'

const STEPS = ['Foto KTM', 'Selfie', 'Cek data']

function Tips({ items }) {
  return (
    <ul className="mt-4 space-y-1.5">
      {items.map((text) => (
        <li key={text} className="flex items-center gap-2 text-sm text-black">
          <CheckIcon className="size-4 shrink-0" />
          {text}
        </li>
      ))}
    </ul>
  )
}

export default function VerificationPage() {
  const { user, token, updateUser } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [ktmUrl, setKtmUrl] = useState('')
  const [selfieUrl, setSelfieUrl] = useState('')
  const [form, setForm] = useState({
    fullName: user.full_name,
    nim: '',
    campus: '',
    validUntil: '',
    phone: '',
  })
  const [error, setError] = useState('')
  const [attempted, setAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const currentMonth = new Date().toISOString().slice(0, 7)

  function setField(key) {
    return (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))
  }

  function goBack() {
    setError('')
    setAttempted(false)
    if (step > 1) setStep(step - 1)
    else navigate('/profil')
  }

  const required = (value) => (attempted && !String(value).trim() ? 'Wajib diisi' : undefined)

  function next(target, ok) {
    if (!ok) {
      setAttempted(true)
      return
    }
    setAttempted(false)
    setStep(target)
  }

  function validateForm() {
    if (![form.fullName, form.nim, form.campus, form.validUntil, form.phone].every((x) => String(x).trim())) {
      return 'Wajib diisi'
    }
    if (form.fullName.trim().length < 2) return 'Nama lengkap minimal 2 karakter.'
    if (!/^\d{5,20}$/.test(form.nim.trim())) return 'NIM harus berupa angka.'
    if (!/^(\+62|62|0)8\d{8,12}$/.test(form.phone.replace(/[\s-]/g, ''))) {
      return 'Nomor telepon tidak valid (contoh: 081234567891).'
    }
    return ''
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const message = validateForm()
    if (message) {
      setAttempted(true)
      setError(message === 'Wajib diisi' ? '' : message)
      return
    }

    setError('')
    setSubmitting(true)
    try {
      const data = await apiRequest('/verification', {
        method: 'POST',
        token,
        body: {
          full_name: form.fullName.trim(),
          nim: form.nim.trim(),
          campus: form.campus,
          ktm_valid_until: form.validUntil,
          phone: form.phone,
          ktm_image_url: ktmUrl,
          selfie_url: selfieUrl,
        },
      })
      updateUser(data)
      navigate('/profil', { replace: true, state: { justVerified: true } })
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  const buttonClass =
    'mt-8 w-full rounded-xl bg-brand-yellow py-3.5 text-lg font-semibold text-black hover:brightness-95 disabled:opacity-50'
  const card = 'sm:rounded-2xl sm:border sm:border-neutral-200 sm:bg-white sm:p-8'

  return (
    <FlowShell
      title="Verifikasi KTM"
      subtitle={`Langkah ${step} dari ${STEPS.length}`}
      onBack={goBack}
      hideSubtitleOnMobile
      width="max-w-2xl"
    >
      <div className={card}>
        <Stepper steps={STEPS} step={step} />
      </div>

      <div className={card}>
      {step === 1 && (
        <section className="flex flex-col">
          <h2 className="mb-3 text-xl font-semibold">Ambil foto KTM</h2>
          <PhotoPicker
            icon={IdCardIcon}
            placeholder="Ambil foto KTM"
            url={ktmUrl}
            onChange={setKtmUrl}
          />
          {attempted && !ktmUrl && <p className="mt-2 text-sm text-red-700">Foto KTM wajib diupload</p>}
          <Tips items={['Tulisan jelas, tidak buram', 'Tidak silau atau terpotong', 'Masih berlaku']} />
          <button
            type="button"
            onClick={() => next(2, Boolean(ktmUrl))}
            className={buttonClass}
          >
            Lanjut
          </button>
        </section>
      )}

      {step === 2 && (
        <section className="flex flex-col">
          <h2 className="mb-3 text-xl font-semibold">Selfie dengan KTM</h2>
          <PhotoPicker
            icon={UserIcon}
            placeholder="Ambil foto"
            url={selfieUrl}
            onChange={setSelfieUrl}
          />
          {attempted && !selfieUrl && <p className="mt-2 text-sm text-red-700">Foto selfie wajib diupload</p>}
          <Tips items={['Cahaya cukup terang', 'Lepas masker dan kacamata hitam']} />
          <button
            type="button"
            onClick={() => next(3, Boolean(selfieUrl))}
            className={buttonClass}
          >
            Lanjut
          </button>
        </section>
      )}

      {step === 3 && (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col">
          <h2 className="text-xl font-semibold">Cek data</h2>
          <p className="mt-1 text-sm text-neutral-600">Isi data sesuai KTM-mu.</p>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <FormField
              id="full-name"
              label="Nama lengkap"
              error={required(form.fullName)}
              value={form.fullName}
              onChange={setField('fullName')}
              autoComplete="name"
            />
            <FormField
              id="nim"
              label="NIM / NRP / NPM"
              error={required(form.nim)}
              value={form.nim}
              onChange={setField('nim')}
              inputMode="numeric"
              placeholder="00000123456"
            />
            <FormField id="campus" label="Kampus" error={required(form.campus)} value={form.campus} onChange={setField('campus')}>
              <option value="">Pilih kampus</option>
              {CAMPUSES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </FormField>
            <FormField
              id="valid-until"
              label="KTM berlaku sampai"
              type="month"
              error={required(form.validUntil)}
              min={currentMonth}
              value={form.validUntil}
              onChange={setField('validUntil')}
              hint="Pilih bulan dan tahun."
            />
            <FormField
              id="phone"
              label="Nomor telepon"
              error={required(form.phone)}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={form.phone}
              onChange={setField('phone')}
              placeholder="081234567891"
            />
          </div>

          {error && (
            <p role="alert" className="mt-4 text-sm font-medium text-red-700">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting} className={buttonClass}>
            {submitting ? 'Mengirim...' : 'Kirim verifikasi'}
          </button>
        </form>
      )}
      </div>
    </FlowShell>
  )
}

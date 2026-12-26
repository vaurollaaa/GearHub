import { useState } from 'react'
import AlertDialog from './AlertDialog'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'

// "Edit profil": ubah nama tampilan (seperti dialog di Android).
export default function EditProfileDialog({ onClose }) {
  const { user, token, updateUser } = useAuth()
  const [name, setName] = useState(user.full_name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save() {
    if (!name.trim()) {
      setError('Nama tidak boleh kosong')
      return
    }
    setSaving(true)
    setError('')
    try {
      const data = await apiRequest('/auth/me', { method: 'PATCH', token, body: { full_name: name } })
      updateUser(data)
      onClose()
    } catch (err) {
      setError(err.message || 'Gagal menyimpan perubahan nama')
      setSaving(false)
    }
  }

  return (
    <AlertDialog
      title="Edit profil"
      confirmLabel={saving ? 'Menyimpan...' : 'Simpan'}
      confirmDisabled={saving}
      onConfirm={save}
      dismissLabel="Batal"
      onDismiss={() => !saving && onClose()}
    >
      <label htmlFor="display-name" className="block text-xs font-medium text-neutral-600">
        Nama tampilan
      </label>
      <input
        id="display-name"
        type="text"
        value={name}
        maxLength={100}
        disabled={saving}
        autoFocus
        onChange={(e) => {
          setName(e.target.value)
          setError('')
        }}
        onKeyDown={(e) => e.key === 'Enter' && save()}
        className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-4 text-base text-black focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
      />
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </AlertDialog>
  )
}

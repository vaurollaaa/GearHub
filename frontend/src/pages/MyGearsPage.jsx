import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AlertDialog from '../components/AlertDialog'
import EditGearDialog from '../components/EditGearDialog'
import GearCard from '../components/GearCard'
import { BoxIcon, PlusIcon } from '../components/icons'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { apiRequest } from '../lib/api'
import { useApi } from '../lib/useApi'

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  )
}

export default function MyGearsPage() {
  const { token } = useAuth()
  const { data, loading, error } = useApi('/gears/mine')
  const [gears, setGears] = useState(null)
  const [editing, setEditing] = useState(null) // detail gear yang sedang diedit
  const [deleting, setDeleting] = useState(null) // kartu gear yang akan dihapus
  const [busyId, setBusyId] = useState(null)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (data) setGears(data)
  }, [data])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(t)
  }, [toast])

  async function openEdit(gear) {
    setBusyId(gear.id)
    try {
      setEditing(await apiRequest(`/gears/${gear.id}`, { token }))
    } catch (err) {
      setToast(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function saveEdit(body) {
    const updated = await apiRequest(`/gears/${editing.id}`, { method: 'PUT', token, body })
    setGears((list) => list.map((g) => (g.id === updated.id ? updated : g)))
    setEditing(null)
    setToast('Perubahan gear disimpan')
  }

  async function confirmDelete() {
    const gear = deleting
    setDeleting(null)
    setBusyId(gear.id)
    try {
      await apiRequest(`/gears/${gear.id}`, { method: 'DELETE', token })
      setGears((list) => list.filter((g) => g.id !== gear.id))
      setToast('Gear dihapus')
    } catch (err) {
      setToast(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Gear Saya"
        subtitle="Semua gear yang kamu sewakan."
        back={{ to: '/profil', label: 'Kembali ke profil' }}
        action={
          <Link
            to="/tambah-gear"
            className="hidden items-center gap-2 rounded-xl bg-brand-yellow px-5 py-2.5 font-semibold text-black hover:brightness-95 sm:flex"
          >
            <PlusIcon className="size-5" />
            Tambah gear
          </Link>
        }
      />

      {loading && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[290px] animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100" />
          ))}
        </div>
      )}
      {error && <p className="text-red-700">{error}</p>}
      {gears && gears.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center">
          <BoxIcon className="size-14 text-neutral-400" />
          <p className="mt-4 text-lg font-bold">Belum ada gear yang kamu sewakan</p>
          <p className="mt-2 text-sm text-neutral-600">
            Tambahkan gear kamu agar bisa disewa oleh pengguna lain.
          </p>
          <Link to="/tambah-gear" className="mt-5 rounded-xl bg-brand-yellow px-6 py-3 text-sm font-semibold text-black">
            Tambah gear sekarang
          </Link>
        </div>
      )}
      {gears && gears.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {gears.map((gear) => (
            <div key={gear.id} className="flex flex-col gap-2">
              <GearCard gear={gear} className="flex-1" />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busyId === gear.id}
                  onClick={() => openEdit(gear)}
                  className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white text-sm font-semibold hover:border-brand-blue hover:text-brand-blue disabled:opacity-50"
                >
                  <PencilIcon /> Edit
                </button>
                <button
                  type="button"
                  disabled={busyId === gear.id}
                  onClick={() => setDeleting(gear)}
                  className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white text-sm font-semibold text-red-700 hover:border-red-300 hover:bg-red-50 disabled:opacity-50"
                >
                  <TrashIcon /> Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && <EditGearDialog gear={editing} onSave={saveEdit} onClose={() => setEditing(null)} />}

      {deleting && (
        <AlertDialog
          title="Hapus gear?"
          confirmLabel="Hapus"
          confirmTone="error"
          onConfirm={confirmDelete}
          dismissLabel="Batal"
          onDismiss={() => setDeleting(null)}
        >
          Gear &quot;{deleting.name}&quot; akan dihapus dari daftar kamu.
        </AlertDialog>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-lg bg-neutral-800 px-4 py-3 text-sm text-white shadow-lg lg:bottom-8"
        >
          {toast}
        </div>
      )}
    </div>
  )
}

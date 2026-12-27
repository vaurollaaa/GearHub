import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  BoxIcon,
  ChevronRightIcon,
  HelpIcon,
  HistoryIcon,
  LockIcon,
  PlusIcon,
  ShieldIcon,
  UserEditIcon,
} from '../components/icons'
import AlertDialog from '../components/AlertDialog'
import EditProfileDialog from '../components/EditProfileDialog'
import HelpDialog from '../components/HelpDialog'
import PageHeader from '../components/PageHeader'
import WalletHistoryDialog from '../components/WalletHistoryDialog'
import { useAuth } from '../context/AuthContext'
import { formatRupiah, initials } from '../lib/format'
import { useApi } from '../lib/useApi'

function MenuGroup({ title, children }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-sm font-semibold text-black lg:uppercase lg:tracking-wide lg:text-neutral-500">{title}</h2>
      <div className="divide-y divide-neutral-300/70 overflow-hidden rounded-2xl bg-neutral-100 lg:divide-neutral-100 lg:border lg:border-neutral-200 lg:bg-white">
        {children}
      </div>
    </section>
  )
}

function MenuLink({ to, icon: Icon, label, locked, onClick }) {
  const content = (
    <>
      <span className={`flex size-9 items-center justify-center rounded-lg ${locked ? 'bg-neutral-100' : 'bg-brand-blue/10 text-brand-blue'}`}>
        <Icon className="size-5" />
      </span>
      <span className="flex-1 font-medium">{label}</span>
      {locked ? <LockIcon className="size-4" /> : <ChevronRightIcon className="size-5 text-neutral-400" />}
    </>
  )

  if (locked) {
    return (
      <div aria-disabled="true" className="flex items-center gap-3 px-4 py-3 text-neutral-400">
        {content}
      </div>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-neutral-50">
        {content}
      </button>
    )
  }
  return (
    <Link to={to} className="flex items-center gap-3 px-4 py-3 hover:bg-neutral-50">
      {content}
    </Link>
  )
}

export default function ProfilePage() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const verified = user.verification_status === 'verified'
  const justVerified = location.state?.justVerified === true
  const [dialog, setDialog] = useState(null) // 'edit' | 'ledger' | 'help' | 'logout'
  const close = () => setDialog(null)
  const { data: wallet } = useApi(verified ? '/wallet' : null)

  return (
    <div>
      <PageHeader title="Profil" />

      <div className="grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-6">
        <aside className="flex flex-col gap-4 lg:sticky lg:top-8">
          <div className="flex flex-col items-center text-center lg:rounded-3xl lg:border lg:border-neutral-200 lg:bg-white lg:p-6">
            <span className="flex size-16 items-center justify-center rounded-2xl bg-linear-to-b from-brand-yellow to-amber-700 text-2xl font-bold text-white lg:size-28 lg:rounded-3xl lg:text-4xl">
              {initials(user.full_name)}
            </span>
            <p className="mt-3 text-lg font-bold lg:mt-4 lg:text-xl">{user.full_name}</p>
            <p className="break-all text-sm text-neutral-600">{user.email}</p>
            <span
              className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                verified ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'
              }`}
            >
              <ShieldIcon className="size-4" />
              {verified ? 'Terverifikasi' : 'Belum terverifikasi'}
            </span>
          </div>

          <div className="flex flex-col items-center gap-1 lg:hidden">
            {verified && (
              <button
                type="button"
                onClick={() => setDialog('ledger')}
                className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-4 py-1.5 text-xs font-semibold"
              >
                Saldo: {formatRupiah(user.balance)}
                <ChevronRightIcon className="size-3.5" />
              </button>
            )}
            {wallet?.held_deposit > 0 && (
              <p className="text-xs text-neutral-600">Deposit ditahan: {formatRupiah(wallet.held_deposit)}</p>
            )}
          </div>

          <div className="hidden rounded-3xl bg-brand-blue p-5 text-white lg:block">
            <p className="text-sm opacity-90">Saldo GearHub</p>
            <p className="mt-1 text-3xl font-bold">{formatRupiah(user.balance)}</p>
            {wallet?.held_deposit > 0 && (
              <p className="mt-1 text-sm opacity-90">Deposit ditahan: {formatRupiah(wallet.held_deposit)}</p>
            )}
            {verified && (
              <button
                type="button"
                onClick={() => setDialog('ledger')}
                className="mt-4 inline-flex items-center gap-1 rounded-full bg-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/30"
              >
                Lihat riwayat saldo
                <ChevronRightIcon className="size-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDialog('logout')}
            className="hidden w-full rounded-2xl border border-neutral-300 bg-white py-3 font-semibold text-red-700 hover:bg-red-50 lg:block"
          >
            Keluar
          </button>
        </aside>

        <div className="flex flex-col gap-6">
          {justVerified && (
            <p role="status" className="rounded-2xl bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
              Verifikasi berhasil. Gear saya, Tambah gear, dan Aktivitas sewa sudah terbuka.
            </p>
          )}

          {!verified && (
            <div className="flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
              <ShieldIcon className="mt-0.5 size-6 shrink-0" />
              <div>
                <p className="font-semibold">Akun belum terverifikasi</p>
                <p className="mt-1 text-sm">
                  Verifikasi KTM dulu supaya bisa ajukan sewa atau menyewakan gear.
                </p>
                <Link
                  to="/verifikasi"
                  className="mt-3 inline-block rounded-xl bg-brand-blue px-4 py-2 text-sm font-semibold text-white"
                >
                  Verifikasi sekarang
                </Link>
              </div>
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            <MenuGroup title="Akun">
              <MenuLink icon={UserEditIcon} label="Edit profil" onClick={() => setDialog('edit')} />
            </MenuGroup>

            <div className="flex flex-col gap-6">
              <MenuGroup title="Gear saya">
                <MenuLink to="/gear-saya" icon={BoxIcon} label="Gear saya" locked={!verified} />
                <MenuLink to="/tambah-gear" icon={PlusIcon} label="Tambah gear" locked={!verified} />
              </MenuGroup>
            </div>

            <MenuGroup title="Aktivitas">
              <MenuLink to="/aktivitas" icon={HistoryIcon} label="Aktivitas sewa" locked={!verified} />
            </MenuGroup>

            <MenuGroup title="Bantuan">
              <MenuLink icon={HelpIcon} label="Bantuan & FAQ" onClick={() => setDialog('help')} />
            </MenuGroup>
          </div>

          <button
            type="button"
            onClick={() => setDialog('logout')}
            className="w-full rounded-2xl border border-neutral-300 bg-white py-3 font-semibold text-red-700 hover:bg-red-50 lg:hidden"
          >
            Keluar
          </button>
        </div>
      </div>

      {dialog === 'edit' && <EditProfileDialog onClose={close} />}
      {dialog === 'ledger' && <WalletHistoryDialog onClose={close} />}
      {dialog === 'help' && <HelpDialog onClose={close} />}
      {dialog === 'logout' && (
        <AlertDialog
          title="Keluar dari akun?"
          confirmLabel="Keluar"
          confirmTone="error"
          onConfirm={() => {
            close()
            logout()
          }}
          dismissLabel="Batal"
          onDismiss={close}
        >
          Kamu perlu login lagi untuk menyewa gear.
        </AlertDialog>
      )}
    </div>
  )
}

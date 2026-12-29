import { NavLink, Outlet } from 'react-router-dom'
import { HistoryIcon, HomeIcon, LockIcon, PlusIcon, SearchIcon, UserIcon } from './icons'
import { useAuth } from '../context/AuthContext'
import { initials } from '../lib/format'

const NAV = [
  { to: '/beranda', label: 'Beranda', Icon: HomeIcon },
  { to: '/pencarian', label: 'Pencarian', Icon: SearchIcon },
  { to: '/tambah-gear', label: 'Tambah gear', Icon: PlusIcon, requiresVerified: true },
  { to: '/aktivitas', label: 'Aktivitas', Icon: HistoryIcon, requiresVerified: true },
  { to: '/profil', label: 'Profil', Icon: UserIcon },
]

// Desktop (lg+): sidebar tetap di kiri. Tablet/HP: bar navigasi di bawah.
export default function AppLayout() {
  const { user } = useAuth()
  const verified = user?.verification_status === 'verified'
  const isLocked = (item) => Boolean(item.requiresVerified) && !verified

  return (
    <div className="min-h-screen bg-neutral-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-neutral-200 bg-white lg:flex">
        <NavLink to="/beranda" className="px-7 pb-6 pt-8 text-[28px] font-bold tracking-tight text-brand-blue">
          GearHub
        </NavLink>

        <nav className="flex flex-1 flex-col gap-1 px-4" aria-label="Menu utama">
          {NAV.map((item) => {
            const locked = isLocked(item)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={locked ? 'Verifikasi KTM dulu' : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-medium transition-colors ${
                    locked
                      ? `text-neutral-400 hover:bg-neutral-100 ${isActive ? 'bg-neutral-100' : ''}`
                      : isActive
                        ? 'bg-brand-blue/10 text-brand-blue'
                        : 'text-neutral-700 hover:bg-neutral-100'
                  }`
                }
              >
                <item.Icon className="size-6" />
                {item.label}
                {locked && <LockIcon className="ml-auto size-4" />}
              </NavLink>
            )
          })}
        </nav>

        <NavLink
          to="/profil"
          className="m-4 flex items-center gap-3 rounded-2xl border border-neutral-200 p-3 hover:bg-neutral-50"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-yellow font-semibold">
            {initials(user?.full_name ?? '')}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{user?.full_name}</span>
            <span className="block truncate text-xs text-neutral-500">{user?.email}</span>
          </span>
        </NavLink>
      </aside>

      <main className="overflow-x-clip pb-24 lg:pb-10 lg:pl-64">
        <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
          <Outlet />
        </div>
      </main>

      <nav
        aria-label="Menu utama"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {NAV.map((item) => {
          const locked = isLocked(item)
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                  locked ? 'text-neutral-300' : isActive ? 'text-brand-blue' : 'text-neutral-500'
                }`
              }
            >
              <item.Icon className="size-6" />
              {item.label}
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}

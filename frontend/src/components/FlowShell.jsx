import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeftIcon } from './icons'

// Kerangka halaman alur (ajukan sewa, bayar, cek kondisi) yang berdiri di luar sidebar.
// `aside` (opsional) tampil sebagai kolom kanan di layar lebar, di bawah konten pada HP.
export default function FlowShell({
  title,
  subtitle,
  backTo,
  onBack,
  children,
  aside,
  footer,
  narrow = false,
  width,
  floatingBack = false,
  asideDesktopOnly = false,
  footerMobileOnly = false,
  hideSubtitleOnMobile = false,
}) {
  const maxW = width ?? (narrow ? 'max-w-xl' : 'max-w-5xl')
  const navigate = useNavigate()
  return (
    <div className="flex min-h-screen flex-col bg-white sm:bg-neutral-50">
      {floatingBack && (
        <button
          type="button"
          aria-label="Kembali"
          onClick={() => (onBack ? onBack() : backTo ? navigate(backTo) : navigate(-1))}
          className="fixed left-4 top-4 z-30 flex size-10 items-center justify-center rounded-xl bg-white shadow-md lg:hidden"
        >
          <ArrowLeftIcon />
        </button>
      )}
      <header className={`sticky top-0 z-20 border-b border-neutral-200 bg-white/95 backdrop-blur ${floatingBack ? 'hidden lg:block' : ''}`}>
        <div className={`mx-auto flex h-16 ${maxW} items-center gap-3 px-4 sm:px-6`}>
          <button
            type="button"
            aria-label="Kembali"
            onClick={() => (onBack ? onBack() : backTo ? navigate(backTo) : navigate(-1))}
            className="flex size-10 items-center justify-center rounded-full hover:bg-neutral-100"
          >
            <ArrowLeftIcon />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold leading-tight sm:text-xl">{title}</h1>
            {subtitle && <p className={`truncate text-xs text-neutral-500 ${hideSubtitleOnMobile ? 'hidden sm:block' : ''}`}>{subtitle}</p>}
          </div>
          <Link to="/beranda" className="hidden text-xl font-bold text-brand-blue sm:block">
            GearHub
          </Link>
        </div>
      </header>

      <div
        className={`mx-auto w-full flex-1 px-4 sm:px-6 lg:py-8 ${floatingBack ? 'pb-6 pt-0' : 'py-6'} ${maxW} ${
          aside ? 'grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]' : ''
        }`}
      >
        <div className="flex min-w-0 flex-col gap-6 sm:gap-5">{children}</div>
        {aside && <div className={`${asideDesktopOnly ? 'hidden lg:flex' : 'flex'} flex-col gap-5 lg:sticky lg:top-24`}>{aside}</div>}
      </div>

      {footer && (
        <div className={`sticky bottom-0 z-20 border-t border-neutral-200 bg-white/95 backdrop-blur ${footerMobileOnly ? 'lg:hidden' : ''}`}>
          <div className={`mx-auto px-4 py-3 sm:px-6 ${maxW}`}>{footer}</div>
        </div>
      )}
    </div>
  )
}

import { Link } from 'react-router-dom'
import { ArrowLeftIcon } from './icons'

// Judul halaman untuk konten di dalam AppLayout.
// HP: judul polos (tanpa subjudul), tombol kembali berupa panah; `inlineAction` tampil di kanan judul.
export default function PageHeader({ title, subtitle, back, action, inlineAction }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-x-4 gap-y-2 sm:mb-6">
      <div className="min-w-0 flex-1 basis-full sm:basis-0">
        {back && (
          <Link to={back.to} className="mb-2 hidden items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-brand-blue sm:inline-flex">
            <ArrowLeftIcon className="size-4" />
            {back.label}
          </Link>
        )}
        <div className="flex items-center gap-2">
          {back && (
            <Link to={back.to} aria-label={back.label} className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-neutral-100 sm:hidden">
              <ArrowLeftIcon className="size-6" />
            </Link>
          )}
          <h1 className="min-w-0 flex-1 text-2xl font-bold tracking-tight lg:text-3xl">{title}</h1>
          {inlineAction && <div className="sm:hidden">{inlineAction}</div>}
        </div>
        {subtitle && <p className="mt-1 hidden text-sm text-neutral-600 sm:block">{subtitle}</p>}
      </div>
      {action && <div className="w-full sm:w-auto">{action}</div>}
    </div>
  )
}

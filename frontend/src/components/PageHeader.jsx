import { Link } from 'react-router-dom'
import { ArrowLeftIcon } from './icons'

// Judul halaman untuk konten di dalam AppLayout.
export default function PageHeader({ title, subtitle, back, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1 basis-full sm:basis-0">
        {back && (
          <Link to={back.to} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-brand-blue">
            <ArrowLeftIcon className="size-4" />
            {back.label}
          </Link>
        )}
        <h1 className="text-2xl font-bold tracking-tight lg:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-neutral-600">{subtitle}</p>}
      </div>
      {action && <div className="w-full sm:w-auto">{action}</div>}
    </div>
  )
}

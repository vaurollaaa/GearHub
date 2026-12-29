import { useState } from 'react'
import { ChevronRightIcon } from './icons'
import {
  MONTH_NAMES,
  daysInMonth,
  formatFieldDate,
  parseISO,
  toISO,
  weekdayOf,
} from '../lib/rentDates'

const WEEKDAYS = ['M', 'S', 'S', 'R', 'K', 'J', 'S']

// Dialog pilih tanggal seperti DatePickerDialog Material 3 di Android: tanggal yang tidak
// bisa dipilih tampil abu-abu, dengan info batas di bawah tanggal terpilih.
export default function DatePickerDialog({
  title,
  info,
  value,
  initialMonth,
  today,
  isSelectable,
  onConfirm,
  onClose,
}) {
  const start = parseISO(value ?? initialMonth ?? today)
  const [selected, setSelected] = useState(value ?? null)
  const [view, setView] = useState({ year: start.year, month: start.month })

  const firstWeekday = weekdayOf(toISO(view.year, view.month, 1))
  const total = daysInMonth(view.year, view.month)
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ]

  function moveMonth(delta) {
    setView((prev) => {
      const index = prev.year * 12 + prev.month + delta
      return { year: Math.floor(index / 12), month: index % 12 }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-white pb-3 pt-4 shadow-xl"
      >
        <p className="px-6 text-sm text-neutral-600">{title}</p>
        <p className="mt-2 px-6 text-2xl">{selected ? formatFieldDate(selected) : 'Belum dipilih'}</p>
        {info && <p className="mt-1.5 px-6 text-xs text-neutral-600">{info}</p>}

        <div className="mt-3 flex items-center justify-between border-t border-neutral-200 px-6 pt-3">
          <p className="text-sm font-medium">
            {MONTH_NAMES[view.month]} {view.year}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => moveMonth(-1)}
              aria-label="Bulan sebelumnya"
              className="flex size-9 items-center justify-center rounded-full hover:bg-neutral-100"
            >
              <ChevronRightIcon className="size-5 rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => moveMonth(1)}
              aria-label="Bulan berikutnya"
              className="flex size-9 items-center justify-center rounded-full hover:bg-neutral-100"
            >
              <ChevronRightIcon className="size-5" />
            </button>
          </div>
        </div>

        <div className="mt-1 grid grid-cols-7 gap-y-1 px-3 text-center">
          {WEEKDAYS.map((name, i) => (
            <span key={i} className="py-1 text-xs text-neutral-500">
              {name}
            </span>
          ))}
          {cells.map((day, i) => {
            if (day === null) return <span key={`blank-${i}`} />
            const iso = toISO(view.year, view.month, day)
            const ok = isSelectable(iso)
            const isSelected = iso === selected
            const isToday = iso === today
            return (
              <button
                key={iso}
                type="button"
                disabled={!ok}
                onClick={() => setSelected(iso)}
                aria-pressed={isSelected}
                className={`mx-auto flex size-10 items-center justify-center rounded-full text-sm ${
                  isSelected
                    ? 'bg-brand-blue text-white'
                    : ok
                      ? `hover:bg-neutral-100 ${isToday ? 'border border-brand-blue' : ''}`
                      : 'cursor-not-allowed text-neutral-300'
                }`}
              >
                {day}
              </button>
            )
          })}
        </div>

        <div className="mt-2 flex justify-end gap-2 px-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2 text-sm font-medium text-brand-blue hover:bg-neutral-100"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!selected}
            onClick={() => selected && onConfirm(selected)}
            className="rounded-full px-4 py-2 text-sm font-medium text-brand-blue hover:bg-neutral-100 disabled:text-neutral-400 disabled:hover:bg-transparent"
          >
            Pilih
          </button>
        </div>
      </div>
    </div>
  )
}

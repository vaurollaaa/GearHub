import { useMemo, useState } from 'react'
import BottomSheet from './BottomSheet'
import DatePickerDialog from './DatePickerDialog'
import { StarIcon } from './icons'
import { formatRupiah, todayISO } from '../lib/format'
import { formatShortDate } from '../lib/rentDates'
import {
  AVAILABILITY_OPTIONS,
  BUDGET_PRESETS,
  MIN_PRICE_SLIDER,
  PRICE_SLIDER_STEP,
  RATING_OPTIONS,
  SORT_OPTIONS,
  activeSheetFilterCount,
  clearSheetFilters,
  filterAndSort,
  formatShortRupiah,
  priceCeilingFor,
} from '../lib/searchEngine'

function Pill({ label, selected, onClick, icon }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm ${
        selected
          ? 'border-brand-blue bg-brand-blue/10 font-semibold text-brand-blue'
          : 'border-neutral-300'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}

export function customDateLabel(start, end) {
  if (!start) return null
  if (!end || end === start) return formatShortDate(start)
  return `${formatShortDate(start)} – ${formatShortDate(end)}`
}

// Sheet "Filter pencarian" (SearchFilterSheet.kt di Android).
export function FilterSheet({ criteria, gears, activePoint, onApply, onClose }) {
  const [draft, setDraft] = useState(criteria)
  const [picker, setPicker] = useState(null) // 'start' | 'end'
  const today = todayISO()
  const ceiling = useMemo(() => priceCeilingFor(gears), [gears])
  const previewCount = useMemo(
    () => filterAndSort(gears, draft, today, activePoint).length,
    [gears, draft, today, activePoint],
  )
  const count = activeSheetFilterCount(draft)
  const sliderValue = Math.min(Math.max(draft.maxPricePerDay ?? ceiling, MIN_PRICE_SLIDER), ceiling)

  return (
    <>
      <BottomSheet
        title="Filter pencarian"
        onClose={onClose}
        action={
          count > 0 ? (
            <button
              type="button"
              onClick={() => setDraft(clearSheetFilters(draft))}
              className="rounded-full px-3 py-2 text-sm font-semibold text-brand-blue"
            >
              Reset
            </button>
          ) : null
        }
        footer={
          <button
            type="button"
            onClick={() => {
              onApply(draft)
              onClose()
            }}
            className="h-[52px] w-full rounded-xl bg-brand-yellow font-semibold text-black"
          >
            Tampilkan {previewCount} gear
          </button>
        }
      >
        <section className="flex flex-col gap-2.5">
          <h3 className="text-base font-bold">Ketersediaan tanggal</h3>
          <div className="flex flex-wrap gap-2">
            {AVAILABILITY_OPTIONS.filter((o) => o.key !== 'CUSTOM').map((o) => (
              <Pill
                key={o.key}
                label={o.label}
                selected={draft.availability === o.key}
                onClick={() =>
                  setDraft({ ...draft, availability: o.key, customStart: null, customEnd: null })
                }
              />
            ))}
            <Pill
              label={
                customDateLabel(draft.customStart, draft.customEnd) ?? 'Pilih tanggal'
              }
              selected={draft.availability === 'CUSTOM' && draft.customStart != null}
              onClick={() => setPicker('start')}
            />
          </div>
        </section>

        <section className="mt-6 flex flex-col gap-2.5">
          <div className="flex items-center">
            <h3 className="flex-1 text-base font-bold">Harga maksimal per hari</h3>
            <span
              className={`text-sm font-medium ${draft.maxPricePerDay != null ? 'text-brand-blue' : 'text-neutral-600'}`}
            >
              {draft.maxPricePerDay != null ? `≤ ${formatRupiah(draft.maxPricePerDay)}` : 'Semua harga'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Pill
              label="Semua"
              selected={draft.maxPricePerDay == null}
              onClick={() => setDraft({ ...draft, maxPricePerDay: null })}
            />
            {BUDGET_PRESETS.filter((p) => p < ceiling).map((p) => (
              <Pill
                key={p}
                label={`≤ ${formatShortRupiah(p)}`}
                selected={draft.maxPricePerDay === p}
                onClick={() =>
                  setDraft({ ...draft, maxPricePerDay: draft.maxPricePerDay === p ? null : p })
                }
              />
            ))}
          </div>
          <input
            type="range"
            min={MIN_PRICE_SLIDER}
            max={ceiling}
            step={PRICE_SLIDER_STEP}
            value={sliderValue}
            aria-label="Harga maksimal per hari"
            onChange={(e) => {
              const snapped = Number(e.target.value)
              setDraft({ ...draft, maxPricePerDay: snapped >= ceiling ? null : snapped })
            }}
            className="w-full accent-brand-blue"
          />
          <div className="flex justify-between text-xs text-neutral-600">
            <span>{formatRupiah(MIN_PRICE_SLIDER)}</span>
            <span>{formatRupiah(ceiling)}+</span>
          </div>
        </section>

        <section className="mt-6 flex flex-col gap-2.5">
          <h3 className="text-base font-bold">Rating minimal</h3>
          <div className="flex gap-2">
            {RATING_OPTIONS.map(([value, label]) => (
              <Pill
                key={label}
                label={label}
                selected={draft.minRating === value}
                onClick={() => setDraft({ ...draft, minRating: value })}
                icon={value != null ? <StarIcon className="size-4 text-brand-yellow" /> : null}
              />
            ))}
          </div>
        </section>
      </BottomSheet>

      {picker === 'start' && (
        <DatePickerDialog
          title="Pilih tanggal mulai"
          info="Gear yang tersedia mulai tanggal ini akan ditampilkan."
          value={draft.customStart}
          initialMonth={draft.customStart ?? today}
          today={today}
          isSelectable={(iso) => iso >= today}
          onConfirm={(iso) => {
            setDraft({ ...draft, availability: 'CUSTOM', customStart: iso, customEnd: iso })
            setPicker('end')
          }}
          onClose={() => setPicker(null)}
        />
      )}
      {picker === 'end' && draft.customStart && (
        <DatePickerDialog
          title="Pilih tanggal selesai"
          info="Boleh sama dengan tanggal mulai untuk satu hari."
          value={draft.customEnd}
          initialMonth={draft.customEnd ?? draft.customStart}
          today={today}
          isSelectable={(iso) => iso >= draft.customStart}
          onConfirm={(iso) => {
            setDraft({ ...draft, customEnd: iso })
            setPicker(null)
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </>
  )
}

// Sheet "Urutkan gear".
export function SortSheet({ selected, onSelect, onClose }) {
  return (
    <BottomSheet title="Urutkan gear" onClose={onClose}>
      <ul className="flex flex-col">
        {SORT_OPTIONS.map((o) => (
          <li key={o.key}>
            <button
              type="button"
              onClick={() => {
                onSelect(o.key)
                onClose()
              }}
              className="flex w-full items-center gap-3 py-3 text-left"
            >
              <span className="flex-1">
                <span className={`block ${o.key === selected ? 'font-bold' : ''}`}>{o.label}</span>
                <span className="block text-xs text-neutral-600">{o.description}</span>
              </span>
              {o.key === selected && (
                <span className="text-sm font-semibold text-brand-blue">Dipilih</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  )
}

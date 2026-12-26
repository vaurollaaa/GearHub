import { useState } from 'react'
import { PinIcon } from './icons'
import BottomSheet from './BottomSheet'
import GearHubMap from './GearHubMap'
import { requestGps, setArea, setGps, useLocationPref } from '../lib/locationPref'
import {
  AREA_NAMES,
  areaCoordinate,
  COVERAGE_KM,
  DEFAULT_AREA,
  isWithinCoverage,
  nearestArea,
} from '../lib/serviceAreas'

// "Pilih lokasi": pilih area layanan atau pakai posisi saat ini (LocationScreen.kt di Android).
export default function LocationDialog({ onClose }) {
  const pref = useLocationPref()
  const [selected, setSelected] = useState(pref.area)
  const [gps, setGpsState] = useState(pref.usingGps ? pref.gps : null)
  const [accuracy, setAccuracy] = useState(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function useMyLocation() {
    setLoading(true)
    setMessage('')
    try {
      const { point, accuracy: acc } = await requestGps()
      const near = nearestArea(point)
      if (!isWithinCoverage(point)) {
        setGpsState(null)
        setSelected(DEFAULT_AREA)
        setMessage(
          `Posisi GPS kamu di luar jangkauan GearHub (±${Math.round(near.km)} km dari area terdekat). Lokasi dikembalikan ke ${DEFAULT_AREA}.`,
        )
      } else {
        setGpsState(point)
        setAccuracy(acc)
        setSelected(near.name)
      }
    } catch (err) {
      setMessage(err.message)
    } finally {
      setLoading(false)
    }
  }

  function confirm() {
    if (gps) setGps(gps, selected)
    else setArea(selected)
    onClose()
  }

  return (
    <BottomSheet
      title="Pilih lokasi"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={confirm}
          className="h-[52px] w-full rounded-xl bg-brand-yellow font-semibold text-black"
        >
          Konfirmasi lokasi
        </button>
      }
    >
      <GearHubMap
        center={gps ?? areaCoordinate(selected)}
        markerTitle={gps ? 'Lokasi kamu' : selected}
        accuracyMeters={gps ? (accuracy ?? 0) : 0}
        className="mb-4 h-56 w-full"
      />

      <button
        type="button"
        onClick={useMyLocation}
        disabled={loading}
        className="flex w-full items-center gap-2 rounded-xl border border-brand-blue px-4 py-3 text-left font-semibold text-brand-blue disabled:opacity-60"
      >
        <PinIcon className="size-5" />
        {loading ? 'Mengambil lokasi...' : 'Gunakan lokasi saya'}
      </button>
      {gps && (
        <p className="mt-2 text-xs text-neutral-600">
          Koordinat: {gps[0].toFixed(5)}, {gps[1].toFixed(5)}
          {accuracy != null && ` (akurasi ±${Math.round(accuracy)} m)`}
        </p>
      )}
      {message && <p className="mt-2 text-sm text-red-700">{message}</p>}

      <h3 className="mt-5 text-base font-bold">Lokasi tersedia</h3>
      <ul className="mt-2 flex flex-col">
        {AREA_NAMES.map((name) => {
          const isSelected = selected === name
          return (
            <li key={name}>
              <button
                type="button"
                onClick={() => {
                  setSelected(name)
                  setGpsState(null)
                }}
                className="flex w-full items-center gap-3 py-3 text-left"
              >
                <PinIcon className="size-5 shrink-0 text-neutral-500" />
                <span className={`flex-1 ${isSelected ? 'font-bold' : ''}`}>{name}</span>
                {isSelected && <span className="text-sm font-semibold text-brand-blue">Dipilih</span>}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="pb-2 text-xs text-neutral-500">Jangkauan layanan sampai {COVERAGE_KM} km dari area terdekat.</p>
    </BottomSheet>
  )
}

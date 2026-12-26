import { useSyncExternalStore } from 'react'
import { AREA_NAMES, DEFAULT_AREA, SERVICE_AREAS, isWithinCoverage } from './serviceAreas'

// Lokasi pencarian: area yang dipilih, atau posisi GPS bila diizinkan dan masih dalam jangkauan.
const KEY = 'gearhub_location'
const listeners = new Set()

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (saved && AREA_NAMES.includes(saved.area)) {
      return { area: saved.area, gps: saved.gps ?? null, usingGps: Boolean(saved.usingGps && saved.gps) }
    }
  } catch {
    // data rusak: pakai bawaan
  }
  return { area: DEFAULT_AREA, gps: null, usingGps: false }
}

let state = read()

function write(next) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // penyimpanan tidak tersedia: pilihan hanya berlaku selama halaman terbuka
  }
  listeners.forEach((l) => l())
}

export function setArea(area) {
  write({ area, gps: null, usingGps: false })
}

export function setGps(gps, area) {
  write({ area, gps, usingGps: true })
}

export function requestGps() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Browser kamu tidak mendukung lokasi.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          point: [pos.coords.latitude, pos.coords.longitude],
          accuracy: pos.coords.accuracy,
        }),
      (err) =>
        reject(
          new Error(
            err.code === 1
              ? 'Izin lokasi belum diberikan. Aktifkan izin lokasi di browser.'
              : 'Lokasi tidak tersedia. Periksa pengaturan GPS kamu.',
          ),
        ),
      { enableHighAccuracy: true, timeout: 15000 },
    )
  })
}

export function useLocationPref() {
  const snap = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
  const gpsActive = snap.usingGps && snap.gps != null && isWithinCoverage(snap.gps)
  const activePoint = gpsActive ? snap.gps : SERVICE_AREAS[snap.area]
  return { area: snap.area, gps: snap.gps, usingGps: gpsActive, activePoint }
}

// Area layanan dan hitungan jarak, disalin dari ServiceAreas.kt dan GPSHelper.kt di Android.
export const DEFAULT_AREA = 'Gading Serpong'
export const COVERAGE_KM = 50

export const SERVICE_AREAS = {
  'BSD City': [-6.306032, 106.642848],
  'Gading Serpong': [-6.242492922471885, 106.6203480831786],
  'Kelapa Dua': [-6.2395155, 106.6114474],
  Medang: [-6.265696, 106.614639],
  Pagedangan: [-6.29525, 106.629003],
  Karawaci: [-6.20376, 106.630216],
  'Tangerang Kota': [-6.178306, 106.631889],
  'Pondok Aren': [-6.2667, 106.7097],
  'Alam Sutera': [-6.24306, 106.65222],
}

export const AREA_NAMES = Object.keys(SERVICE_AREAS)

export function areaCoordinate(name) {
  if (!name) return null
  const key = AREA_NAMES.find((n) => n.toLowerCase() === name.trim().toLowerCase())
  return key ? SERVICE_AREAS[key] : null
}

export function distanceKm([lat1, lon1], [lat2, lon2]) {
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLon = (lon2 - lon1) * rad
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function nearestArea(point) {
  let best = null
  for (const name of AREA_NAMES) {
    const d = distanceKm(point, SERVICE_AREAS[name])
    if (best === null || d < best.km) best = { name, km: d }
  }
  return best
}

export function isWithinCoverage(point) {
  return nearestArea(point).km <= COVERAGE_KM
}

// Titik ambil gear: koordinat pemilik bila ada, kalau tidak titik tengah area.
export function gearCoordinate(gear) {
  if (gear.latitude != null && gear.longitude != null) return [gear.latitude, gear.longitude]
  return areaCoordinate(gear.pickup_location)
}

// null bila jarak tidak bisa dihitung (lokasi gear bukan area layanan dan tanpa koordinat).
export function gearDistanceKm(from, gear) {
  const target = gearCoordinate(gear)
  if (!from || !target) return null
  return distanceKm(from, target)
}

export function gearDistanceLabel(gear, selectedArea, activePoint, usingGps) {
  if (!usingGps && gear.pickup_location?.toLowerCase() === selectedArea.toLowerCase()) {
    return 'Di area ini'
  }
  const km = gearDistanceKm(activePoint, gear)
  if (km == null) return null
  return `${km.toFixed(1).replace('.', ',')} km`
}

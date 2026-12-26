import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'

const ZOOM = 15

// Peta OpenStreetMap dengan satu penanda berlabel dan lingkaran akurasi
// (GearHubMap.kt di Android). `center` = [lat, lng]; kosong = kotak abu-abu.
export default function GearHubMap({ center, markerTitle, accuracyMeters = 0, className = '' }) {
  const elRef = useRef(null)
  const mapRef = useRef(null)
  const layerRef = useRef(null)
  const lat = center?.[0]
  const lng = center?.[1]

  useEffect(() => {
    if (lat == null || lng == null || !elRef.current) return undefined
    const map = L.map(elRef.current, { scrollWheelZoom: false }).setView([lat, lng], ZOOM)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)
    mapRef.current = map
    layerRef.current = L.layerGroup().addTo(map)
    // Dialog baru terbuka: ukuran wadah baru pasti setelah render pertama.
    const timer = setTimeout(() => map.invalidateSize(), 50)
    return () => {
      clearTimeout(timer)
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [lat == null || lng == null]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    if (!map || !layer || lat == null || lng == null) return
    layer.clearLayers()
    if (accuracyMeters > 0) {
      L.circle([lat, lng], {
        radius: accuracyMeters,
        color: '#005596',
        weight: 2,
        fillColor: '#005596',
        fillOpacity: 0.2,
      }).addTo(layer)
    }
    const pin = L.divIcon({
      className: '',
      html: '<div style="width:18px;height:18px;border-radius:9999px;background:#005596;border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.45)"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    })
    L.marker([lat, lng], { icon: pin, title: markerTitle })
      .bindTooltip(markerTitle ?? '', { permanent: true, direction: 'top', offset: [0, -10] })
      .addTo(layer)
    map.setView([lat, lng], ZOOM)
  }, [lat, lng, markerTitle, accuracyMeters])

  return (
    <div className={`relative z-0 overflow-hidden rounded-2xl bg-neutral-200 ${className}`}>
      {lat != null && lng != null && <div ref={elRef} className="size-full" />}
    </div>
  )
}

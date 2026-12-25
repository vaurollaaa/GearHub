import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

// Kode QR serah-terima, isinya sama dengan PickupPinPolicy.buildQrPayload di Android.
export default function QrCode({ value, size = 200 }) {
  const [src, setSrc] = useState('')

  useEffect(() => {
    let cancelled = false
    QRCode.toDataURL(value, { width: size, margin: 1 }).then((url) => {
      if (!cancelled) setSrc(url)
    })
    return () => {
      cancelled = true
    }
  }, [value, size])

  if (!src) return <div style={{ width: size, height: size }} />
  return <img src={src} alt="Kode QR serah-terima" width={size} height={size} />
}

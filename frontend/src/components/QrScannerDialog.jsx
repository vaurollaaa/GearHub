import jsQR from 'jsqr'
import { useEffect, useRef, useState } from 'react'
import BottomSheet from './BottomSheet'

const MAX_SIDE = 720

function decodeCanvas(canvas, source, width, height, tryInverted) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return jsQR(image.data, image.width, image.height, {
    inversionAttempts: tryInverted ? 'attemptBoth' : 'dontInvert',
  })
}

// Pemindai QR serah-terima lewat kamera (aman dipakai di HP). Di perangkat tanpa kamera
// atau tanpa HTTPS, penyewa bisa memilih foto QR dari galeri.
export default function QrScannerDialog({ onResult, onClose }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const fileRef = useRef(null)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(true)

  useEffect(() => {
    let stream = null
    let frame = 0
    let cancelled = false

    async function start() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError('Kamera hanya bisa dipakai lewat koneksi HTTPS. Kamu bisa memilih foto QR dari galeri.')
        setStarting(false)
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const video = videoRef.current
        video.srcObject = stream
        await video.play()
        setStarting(false)

        const tick = () => {
          if (cancelled) return
          if (video.readyState >= 2 && video.videoWidth > 0) {
            const code = decodeCanvas(canvasRef.current, video, video.videoWidth, video.videoHeight, false)
            if (code?.data) {
              onResult(code.data)
              return
            }
          }
          frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
      } catch (err) {
        setStarting(false)
        setError(
          err?.name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Aktifkan izin kamera di browser, atau pilih foto QR dari galeri.'
            : 'Kamera tidak bisa dibuka. Kamu bisa memilih foto QR dari galeri.',
        )
      }
    }
    start()

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [onResult])

  function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const code = decodeCanvas(canvasRef.current, img, img.naturalWidth, img.naturalHeight, true)
      URL.revokeObjectURL(url)
      if (code?.data) onResult(code.data)
      else setError('QR tidak terbaca di foto itu. Coba foto yang lebih jelas.')
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      setError('Foto tidak bisa dibuka.')
    }
    img.src = url
  }

  return (
    <BottomSheet
      title="Scan QR serah-terima"
      onClose={onClose}
      footer={
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-xl border border-neutral-300 font-semibold hover:bg-neutral-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="h-12 flex-1 rounded-xl border border-brand-blue font-semibold text-brand-blue hover:bg-brand-blue/10"
          >
            Pilih foto QR
          </button>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </div>
      }
    >
      <p className="text-sm text-neutral-600">Arahkan kamera ke QR di akun pemilik gear.</p>
      <div className="relative mx-auto mt-3 aspect-square w-full max-w-sm overflow-hidden rounded-2xl bg-black">
        <video ref={videoRef} playsInline muted className="size-full object-cover" />
        <div className="pointer-events-none absolute inset-8 rounded-2xl border-4 border-white/80" />
        {starting && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-white">
            Membuka kamera...
          </p>
        )}
      </div>
      <canvas ref={canvasRef} className="hidden" />
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </BottomSheet>
  )
}

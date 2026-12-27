import { sanitizePin } from './rentalUi'

const PREFIX = 'gearhub:pickup:'
const PIN_LENGTH = 6

// Sama seperti PickupPinPolicy.parseQrPayload di Android: kode hanya diambil
// jika awalan dan nomor sewa cocok; selain itu null.
export function parseQrPayload(raw, expectedRentalId) {
  const text = (raw ?? '').trim()
  if (!text.startsWith(PREFIX)) return null
  const parts = text.slice(PREFIX.length).split(':')
  if (parts.length !== 2) return null
  if (Number(parts[0]) !== Number(expectedRentalId)) return null
  const pin = parts[1]
  return pin.length === PIN_LENGTH && sanitizePin(pin) === pin ? pin : null
}

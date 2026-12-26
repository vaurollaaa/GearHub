// Aturan validasi sama seperti AuthValidator.kt di Android.
const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
export const MIN_PASSWORD_LENGTH = 8

export function validateName(value) {
  const name = value.trim()
  if (!name) return 'Nama lengkap wajib diisi'
  if (name.length < 3) return 'Nama minimal 3 karakter'
  if (!/^[\p{L} .'-]+$/u.test(name)) return 'Nama hanya boleh berisi huruf'
  return null
}

export function validateEmail(value) {
  const email = value.trim()
  if (!email) return 'Email kampus wajib diisi'
  if (!EMAIL_REGEX.test(email)) return 'Format email tidak valid'
  if (!email.toLowerCase().endsWith('.ac.id')) return 'Gunakan email kampus berakhiran .ac.id'
  return null
}

export function validatePassword(value) {
  if (!value) return 'Password wajib diisi'
  if (value.length < MIN_PASSWORD_LENGTH) return `Password minimal ${MIN_PASSWORD_LENGTH} karakter`
  return null
}

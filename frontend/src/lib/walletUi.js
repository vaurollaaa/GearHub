export const TYPE_LABEL = {
  OPENING_BALANCE: 'Saldo awal',
  RENTAL_PAYMENT: 'Pembayaran sewa',
  DEPOSIT_HOLD: 'Deposit ditahan',
  DEPOSIT_REFUND: 'Deposit dikembalikan',
  OWNER_PAYOUT: 'Pendapatan sewa',
  DAMAGE_COMPENSATION: 'Deposit diterima (kompensasi)',
  ADJUSTMENT: 'Penyesuaian saldo',
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

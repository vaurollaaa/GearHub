"""Aturan deposit, disalin dari DepositPolicy.kt dan DepositMessages.kt di aplikasi Android.

- Rusak berat, atau item utama (item pertama daftar kelengkapan) hilang: deposit ditahan 100%
  dan sewa masuk sengketa.
- Rusak ringan: potongan 50% dari deposit.
- Tiap item kelengkapan lain yang hilang: potongan Rp25.000. Total potongan maksimal sebesar deposit.
"""

from dataclasses import dataclass, field

DEPOSIT = 100000
MINOR_DAMAGE_PERCENT = 50
PER_MISSING_ITEM = 25000

CONDITION_LABEL = {
    "baik": "Baik",
    "rusak_ringan": "Rusak ringan",
    "rusak_berat": "Rusak berat",
}

REFUNDED = "REFUNDED"
PARTIAL = "PARTIAL"
DISPUTED = "DISPUTED"
FORFEITED = "FORFEITED"

DEPOSIT_STATUS_LABEL = {
    REFUNDED: "Deposit dikembalikan",
    PARTIAL: "Deposit dipotong sebagian",
    DISPUTED: "Sengketa deposit",
    FORFEITED: "Deposit ditahan",
}


def rupiah(amount: int) -> str:
    return "Rp" + f"{amount:,}".replace(",", ".")


@dataclass
class Settlement:
    deposit: int
    deduction: int
    status: str
    missing_items: list[str] = field(default_factory=list)
    core_item_missing: bool = False

    @property
    def refund(self) -> int:
        return self.deposit - self.deduction

    @property
    def owner_will_contact(self) -> bool:
        return bool(self.missing_items) or self.status == DISPUTED


def settle(
    condition: str,
    included_items: list[str],
    missing_items: list[str],
    deposit: int = DEPOSIT,
) -> Settlement:
    missing = [item for item in included_items if item in missing_items]
    core = included_items[0] if included_items else None
    core_missing = core is not None and core in missing

    if condition == "rusak_berat" or core_missing:
        return Settlement(deposit, deposit, DISPUTED, missing, core_missing)

    damage_cut = deposit * MINOR_DAMAGE_PERCENT // 100 if condition == "rusak_ringan" else 0
    deduction = min(damage_cut + len(missing) * PER_MISSING_ITEM, deposit)
    status = REFUNDED if deduction == 0 else PARTIAL
    return Settlement(deposit, deduction, status, missing, False)


def deduction_lines(condition: str, s: Settlement) -> list[str]:
    if s.status == DISPUTED:
        if s.core_item_missing:
            reason = f"Item utama ({s.missing_items[0]}) tidak dikembalikan"
        else:
            reason = "Gear rusak berat"
        return [f"{reason}: deposit ditahan 100%"]
    lines = []
    if condition == "rusak_ringan":
        cut = s.deposit * MINOR_DAMAGE_PERCENT // 100
        lines.append(f"Rusak ringan ({MINOR_DAMAGE_PERCENT}%): {rupiah(cut)}")
    if s.missing_items:
        count = len(s.missing_items)
        lines.append(f"{count} item kurang × {rupiah(PER_MISSING_ITEM)}: {rupiah(count * PER_MISSING_ITEM)}")
    return lines


def return_notes(condition: str, s: Settlement, notes: str) -> str:
    text = f"Kondisi: {CONDITION_LABEL[condition]}. "
    if s.missing_items:
        text += f"Kelengkapan kurang: {', '.join(s.missing_items)}. "
    text += f"Potongan deposit: {rupiah(s.deduction)}. "
    text += f"Dikembalikan: {rupiah(s.refund)}."
    if s.status == DISPUTED:
        text += " Status: Sengketa."
    if notes.strip():
        text += f" Catatan: {notes.strip()}"
    return text


def result_message(condition: str, s: Settlement) -> str:
    """Pesan setelah pengembalian dikirim; deposit menunggu konfirmasi pemilik."""
    text = "Laporan pengembalian sudah dikirim ke pemilik.\n\n"
    if s.status == REFUNDED:
        text += (
            f"Estimasi pengembalian deposit {rupiah(s.deposit)} menunggu konfirmasi pemilik "
            "(otomatis disetujui dalam 48 jam jika tidak disanggah)."
        )
    elif s.status == DISPUTED:
        text += "\n".join(deduction_lines(condition, s))
        text += ".\nDeposit ditahan penuh menunggu peninjauan pemilik untuk penyelesaian sengketa."
    else:
        text += "Estimasi potongan deposit:\n"
        text += "\n".join(deduction_lines(condition, s))
        if s.deduction == s.deposit:
            text += "\n(maksimal sebesar deposit)"
        text += (
            f"\n\nEstimasi kembali ke Saldo GearHub: {rupiah(s.refund)} "
            "setelah dikonfirmasi pemilik."
        )
        if s.missing_items:
            text += "\nPemilik akan menghubungi kamu terkait kelengkapan yang kurang."
    return text

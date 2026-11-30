/** Fungsi murni untuk uang dan tanggal, dipakai service dan tes. */

export function daysBetween(fromISO: string, toISO: string): number {
  const from = Date.parse(`${fromISO}T00:00:00Z`)
  const to = Date.parse(`${toISO}T00:00:00Z`)
  if (Number.isNaN(from) || Number.isNaN(to)) return 0
  return Math.round((to - from) / 86_400_000)
}

/** Banyak unit denda yang sudah seharusnya dibebankan sampai hari ini. */
export function fineUnits(daysLate: number, gracePeriod: number, type: string): number {
  const grace = Math.max(0, Math.floor(gracePeriod))
  const eligible = Math.max(0, Math.floor(daysLate) - grace)
  const per = type === 'mingguan' ? 7 : type === 'bulanan' ? 30 : 1
  return Math.floor(eligible / per)
}

export function invoiceTotal(input: any): number {
  let total = Number(input?.jumlah_pokok ?? 0) - Number(input?.diskon ?? 0) + Number(input?.denda ?? 0)
  for (const item of Array.isArray(input?.item_tambahan) ? input.item_tambahan : []) {
    total += Number(item?.jumlah ?? 0)
  }
  return total < 0 ? 0 : total
}

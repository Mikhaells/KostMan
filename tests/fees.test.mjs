import assert from 'node:assert/strict'
import test from 'node:test'
import { daysBetween, fineUnits, invoiceTotal } from '../lib/server/fees.ts'
import { assertProductionSecrets } from '../lib/server/config.ts'

test('denda harian hanya untuk hari setelah grace', () => {
  assert.equal(fineUnits(10, 3, 'harian'), 7)
  assert.equal(fineUnits(3, 3, 'harian'), 0)
  assert.equal(fineUnits(4, 3, 'harian'), 1)
})

test('denda mingguan dan bulanan memakai unit yang benar', () => {
  assert.equal(fineUnits(10, 3, 'mingguan'), 1)
  assert.equal(fineUnits(40, 3, 'bulanan'), 1)
  assert.equal(fineUnits(33, 3, 'bulanan'), 1)
})

test('selisih tanggal tidak terpengaruh zona waktu', () => {
  assert.equal(daysBetween('2026-01-10', '2026-01-20'), 10)
  assert.equal(daysBetween('2026-01-10', '2026-01-10'), 0)
})

test('total invoice menjumlahkan item, diskon, dan denda', () => {
  assert.equal(invoiceTotal({
    jumlah_pokok: 1_000_000,
    item_tambahan: [{ jumlah: 50_000 }, { jumlah: 25_000 }],
    diskon: 25_000,
    denda: 10_000,
  }), 1_060_000)
  assert.equal(invoiceTotal({ jumlah_pokok: 10_000, diskon: 20_000 }), 0)
})

test('produksi menolak secret yang belum diisi', () => {
  const previous = { ...process.env }
  process.env.NODE_ENV = 'production'
  delete process.env.JWT_SECRET
  delete process.env.JWT_REFRESH_SECRET
  delete process.env.ENCRYPTION_KEY
  delete process.env.CRON_SECRET
  const originalError = console.error
  console.error = () => {}
  try {
    assert.throws(() => assertProductionSecrets(), /Konfigurasi server belum lengkap/)
  } finally {
    console.error = originalError
    process.env = previous
  }
})

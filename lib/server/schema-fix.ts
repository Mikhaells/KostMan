// Migrasi 000003: denda bertahap dan nomor dari sequence.
// Dipisah supaya database lama tetap ter-upgrade otomatis.
export const FIXES_SQL = `
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_rotation_required BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE invoices ADD COLUMN IF NOT EXISTS denda_units INTEGER NOT NULL DEFAULT 0;

CREATE SEQUENCE IF NOT EXISTS invoice_number_seq;
CREATE SEQUENCE IF NOT EXISTS contract_number_seq;
CREATE SEQUENCE IF NOT EXISTS ticket_number_seq;

SELECT setval('invoice_number_seq', GREATEST(coalesce((
  SELECT max(substring(nomor_invoice from '([0-9]+)$')::bigint) FROM invoices), 0), 1),
  coalesce((SELECT max(substring(nomor_invoice from '([0-9]+)$')::bigint) FROM invoices), 0) > 0);
SELECT setval('contract_number_seq', GREATEST(coalesce((
  SELECT max(substring(nomor_kontrak from '([0-9]+)$')::bigint) FROM contracts), 0), 1),
  coalesce((SELECT max(substring(nomor_kontrak from '([0-9]+)$')::bigint) FROM contracts), 0) > 0);
SELECT setval('ticket_number_seq', GREATEST(coalesce((
  SELECT max(substring(nomor_tiket from '([0-9]+)$')::bigint) FROM tickets), 0), 1),
  coalesce((SELECT max(substring(nomor_tiket from '([0-9]+)$')::bigint) FROM tickets), 0) > 0);
`

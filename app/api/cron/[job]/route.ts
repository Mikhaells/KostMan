import { NextRequest, NextResponse } from 'next/server'
import { assertProductionSecrets } from '@/lib/server/config'
import { ensureDatabase } from '@/lib/server/db'
import { fail } from '@/lib/server/http'
import { notifyAdmins } from '@/lib/server/notify'
import { generateMonthlyInvoices, markOverdueInvoices, sendDueReminders } from '@/lib/services/billing'
import { expiringContracts, finalizeExpiredContracts } from '@/lib/services/contract'
import { getSettingValue, reminderOwners } from '@/lib/services/setting'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * Dijalankan Vercel Schedules. CRON_SECRET wajib diisi: Vercel mengirim
 * Authorization: Bearer <secret>. User-Agent tidak dipercaya karena bisa dipalsukan.
 */
export async function GET(request: NextRequest, { params }: { params: { job: string } }) {
  try {
    assertProductionSecrets()
    const secret = process.env.CRON_SECRET
    const authorization = request.headers.get('authorization') || ''
    if (!secret || authorization !== `Bearer ${secret}`) {
      return NextResponse.json({ success: false, code: 'UNAUTHORIZED', message: 'Akses ditolak' }, { status: 401 })
    }

    await ensureDatabase()
    const job = params.job

    if (job === 'daily') {
      const terlambat = await markOverdueInvoices()
      const kontrakSelesai = await finalizeExpiredContracts()
      let pengingat = 0
      const akanBerakhir: any[] = []
      for (const ownerID of await reminderOwners()) {
        const reminder = await getSettingValue(ownerID, 'reminder')
        const invoiceH = Number(reminder?.invoice_h) > 0 ? Number(reminder.invoice_h) : 3
        const kontrakH = Number(reminder?.kontrak_h) > 0 ? Number(reminder.kontrak_h) : 7
        pengingat += await sendDueReminders(invoiceH, ownerID)
        akanBerakhir.push(...await expiringContracts(kontrakH, ownerID))
      }
      for (const contract of akanBerakhir) {
        await notifyAdmins(
          'Kontrak akan berakhir',
          `${contract.nomor_kontrak} akan berakhir ${String(contract.tanggal_selesai).slice(0, 10)}`,
          'contract_ending',
          { id: contract.id },
          String(contract.owner_id ?? ''),
        )
      }
      return NextResponse.json({
        success: true,
        message: 'OK',
        data: {
          tagihan_terlambat: terlambat,
          kontrak_selesai: kontrakSelesai,
          pengingat_tagihan: pengingat,
          kontrak_akan_berakhir: akanBerakhir.length,
        },
      })
    }

    if (job === 'monthly') {
      const dibuat = await generateMonthlyInvoices()
      return NextResponse.json({ success: true, message: 'OK', data: { tagihan_dibuat: dibuat } })
    }

    return NextResponse.json({ success: false, code: 'NOT_FOUND', message: 'Job tidak ditemukan' }, { status: 404 })
  } catch (error) {
    return fail(error)
  }
}

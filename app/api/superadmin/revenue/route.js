// GET /api/superadmin/revenue
// Aggregates platform-wide revenue figures.
//   - total_paid_amount: sum of all 'success' payments
//   - total_platform_fees: sum from platform_earnings (if table exists)
//   - total_estate_pending: sum of estate_wallets.pending_balance
//   - total_estate_available: sum of estate_wallets.available_balance
//   - total_estate_earned: sum of estate_wallets.total_earned
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireSuperadminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET() {
  try {
    // Superadmin only: verify the caller's session and role before any privileged work.
    const authCtx = await requireSuperadminContext(await createClient())
    if (authCtx.error) return NextResponse.json({ error: authCtx.error }, { status: authCtx.status })

    const admin = createAdminClient()

    const [{ data: payments }, { data: wallets }] = await Promise.all([
      admin.from('payments').select('amount, status').eq('status', 'success'),
      admin.from('estate_wallets').select('available_balance, pending_balance, total_earned, total_withdrawn'),
    ])

    let total_platform_fees = 0
    try {
      const { data: earnings } = await admin
        .from('platform_earnings')
        .select('platform_fee')
      if (earnings) total_platform_fees = earnings.reduce((s, e) => s + Number(e.platform_fee || 0), 0)
    } catch (e) {
      console.warn('[revenue] platform_earnings unavailable:', e.message)
    }

    const sum = (arr, key) => (arr || []).reduce((s, r) => s + Number(r[key] || 0), 0)

    return NextResponse.json({
      total_paid_amount: sum(payments, 'amount'),
      total_platform_fees,
      total_estate_pending: sum(wallets, 'pending_balance'),
      total_estate_available: sum(wallets, 'available_balance'),
      total_estate_earned: sum(wallets, 'total_earned'),
      total_estate_withdrawn: sum(wallets, 'total_withdrawn'),
      payment_count: (payments || []).length,
      wallet_count: (wallets || []).length,
    })
  } catch (err) {
    console.error('[superadmin/revenue] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

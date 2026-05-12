// GET /api/admin/wallet
// Returns the wallet for the admin's estate plus a recent settlement history
// (platform_earnings rows). Lazily creates the wallet row if missing.
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminContext, getOrCreateEstateWallet } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const admin = createAdminClient()
    const wallet = await getOrCreateEstateWallet(admin, ctx.estateId)

    // Try to load platform_earnings entries (table may be missing pre-migration).
    let earnings = []
    try {
      const { data, error } = await admin
        .from('platform_earnings')
        .select('*')
        .eq('estate_id', ctx.estateId)
        .order('created_at', { ascending: false })
        .limit(20)
      if (!error && data) earnings = data
    } catch (e) {
      console.warn('[admin/wallet] platform_earnings unavailable:', e.message)
    }

    return NextResponse.json({ wallet, earnings })
  } catch (err) {
    console.error('[admin/wallet] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

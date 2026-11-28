// GET /api/superadmin/subscriptions
// Returns one row per estate with its current subscription, features, and
// wallet balances. Follows the existing /api/superadmin/* pattern
// (no role check, service_role client). Treat as a privileged endpoint;
// access is guarded at the routing/UI layer.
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

    const [
      { data: estates },
      { data: subs },
      { data: features },
      { data: wallets },
    ] = await Promise.all([
      admin.from('estates').select('id, name, address, created_at').order('created_at', { ascending: false }),
      admin.from('estate_subscriptions').select('*, subscription_plans(name, slug, monthly_price)'),
      admin.from('estate_features').select('*'),
      admin.from('estate_wallets').select('*'),
    ])

    // Group by estate_id keeping only the latest subscription per estate.
    const latestSubByEstate = {}
    for (const s of subs || []) {
      const prev = latestSubByEstate[s.estate_id]
      if (!prev || new Date(s.created_at) > new Date(prev.created_at)) {
        latestSubByEstate[s.estate_id] = s
      }
    }

    const featuresByEstate = {}
    for (const f of features || []) featuresByEstate[f.estate_id] = f

    const walletByEstate = {}
    for (const w of wallets || []) walletByEstate[w.estate_id] = w

    const rows = (estates || []).map((e) => ({
      estate: e,
      subscription: latestSubByEstate[e.id] || null,
      features: featuresByEstate[e.id] || null,
      wallet: walletByEstate[e.id] || null,
    }))

    return NextResponse.json({ rows })
  } catch (err) {
    console.error('[superadmin/subscriptions GET] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

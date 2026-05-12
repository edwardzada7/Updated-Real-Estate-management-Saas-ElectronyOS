// GET /api/admin/subscription
// Returns the active subscription, plan, feature flags and wallet for the
// admin's estate. Lazily creates rows for estate_features / estate_wallets
// when they don't exist yet.

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  getOrCreateEstateFeatures,
  getOrCreateEstateWallet,
  requireAdminContext,
} from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const admin = createAdminClient()
    const estateId = ctx.estateId

    // Plans (always returned so the upgrade modal can render).
    const { data: plans } = await admin
      .from('subscription_plans')
      .select('*')
      .order('monthly_price', { ascending: true })

    const { data: sub } = await admin
      .from('estate_subscriptions')
      .select('*, subscription_plans(*)')
      .eq('estate_id', estateId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    const features = await getOrCreateEstateFeatures(admin, estateId)
    const wallet = await getOrCreateEstateWallet(admin, estateId)

    return NextResponse.json({
      subscription: sub || null,
      plan: sub?.subscription_plans || null,
      features,
      wallet,
      plans: plans || [],
    })
  } catch (err) {
    console.error('[admin/subscription GET] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

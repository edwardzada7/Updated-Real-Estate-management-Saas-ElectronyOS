// POST /api/admin/subscription/upgrade
// Body: { plan_id: string }
// Effects:
//   1. Marks any existing active subscription for the estate as 'cancelled'.
//   2. Inserts a new active estate_subscriptions row referencing plan_id.
//   3. Auto-syncs estate_features to match the new plan's feature flags.
// We do NOT touch billing/Paystack here. This is the on-platform record.

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminContext, syncFeaturesToPlan } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const { plan_id } = await request.json()
    if (!plan_id) return NextResponse.json({ error: 'plan_id is required' }, { status: 400 })

    const admin = createAdminClient()

    const { data: plan, error: planError } = await admin
      .from('subscription_plans')
      .select('*')
      .eq('id', plan_id)
      .single()
    if (planError || !plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 })
    }

    const estateId = ctx.estateId

    // Cancel any existing active subscription so only one is active.
    await admin
      .from('estate_subscriptions')
      .update({ status: 'cancelled' })
      .eq('estate_id', estateId)
      .eq('status', 'active')

    // Compute expiry — monthly_price + billing_cycle drive the period.
    const now = new Date()
    const expiry = new Date(now)
    const cycle = (plan.billing_cycle || 'monthly').toLowerCase()
    const cycleMonths = { monthly: 1, quarterly: 3, biannual: 6, yearly: 12 }[cycle] || 1
    expiry.setMonth(expiry.getMonth() + cycleMonths)

    const { data: inserted, error: insertError } = await admin
      .from('estate_subscriptions')
      .insert({
        estate_id: estateId,
        subscription_plan_id: plan.id,
        status: 'active',
        started_at: now.toISOString(),
        expires_at: expiry.toISOString(),
        auto_renew: true,
      })
      .select()
      .single()

    if (insertError) {
      console.error('[subscription/upgrade] insert error:', insertError.message)
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    // Sync feature flags to the new plan's flags.
    const features = await syncFeaturesToPlan(admin, estateId, plan)

    return NextResponse.json({
      success: true,
      subscription: inserted,
      features,
      plan,
    })
  } catch (err) {
    console.error('[admin/subscription/upgrade] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

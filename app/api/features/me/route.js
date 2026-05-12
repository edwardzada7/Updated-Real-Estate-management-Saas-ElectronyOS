// Returns the current authenticated user's estate feature flags.
// Used by the resident & admin dashboards to gate UI for new actions
// while keeping historical data viewable.
//
// Response shape:
//   {
//     authenticated: true,
//     estate_id: 'uuid' | null,
//     features: {
//       visitor_codes_enabled: bool,
//       service_charge_enabled: bool,
//       electricity_enabled: bool,
//       marketplace_enabled: bool,
//       community_enabled: bool,
//       addons: {}
//     },
//     subscription: { status, plan_name, expires_at } | null
//   }

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { DEFAULT_FEATURES, getOrCreateEstateFeatures } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({
        authenticated: false,
        estate_id: null,
        features: { ...DEFAULT_FEATURES },
        subscription: null,
      })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('estate_id, role')
      .eq('id', user.id)
      .single()

    if (!profile?.estate_id) {
      return NextResponse.json({
        authenticated: true,
        estate_id: null,
        features: { ...DEFAULT_FEATURES },
        subscription: null,
      })
    }

    // Use admin client for cross-table reads (RLS-bypass) so we always get the row.
    const admin = createAdminClient()
    const features = await getOrCreateEstateFeatures(admin, profile.estate_id)

    const { data: sub } = await admin
      .from('estate_subscriptions')
      .select('status, expires_at, started_at, auto_renew, subscription_plan_id, subscription_plans(name, slug, monthly_price)')
      .eq('estate_id', profile.estate_id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    return NextResponse.json({
      authenticated: true,
      estate_id: profile.estate_id,
      role: profile.role,
      features: {
        visitor_codes_enabled: !!features.visitor_codes_enabled,
        service_charge_enabled: !!features.service_charge_enabled,
        electricity_enabled: !!features.electricity_enabled,
        marketplace_enabled: !!features.marketplace_enabled,
        community_enabled: !!features.community_enabled,
        addons: features.addons || {},
      },
      subscription: sub
        ? {
            status: sub.status,
            plan_name: sub.subscription_plans?.name || null,
            plan_slug: sub.subscription_plans?.slug || null,
            monthly_price: sub.subscription_plans?.monthly_price || 0,
            started_at: sub.started_at,
            expires_at: sub.expires_at,
            auto_renew: sub.auto_renew,
          }
        : null,
    })
  } catch (err) {
    console.error('[features/me] error:', err.message)
    return NextResponse.json(
      { authenticated: false, features: { ...DEFAULT_FEATURES }, subscription: null },
      { status: 200 }
    )
  }
}

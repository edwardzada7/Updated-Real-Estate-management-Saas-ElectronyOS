// POST /api/superadmin/features
// Body: { estate_id, feature, value: boolean }
// Manually toggles a single feature flag on the estate_features row.
import { createAdminClient } from '@/lib/supabase/admin'
import { getOrCreateEstateFeatures } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const ALLOWED_FEATURES = [
  'visitor_codes_enabled',
  'service_charge_enabled',
  'electricity_enabled',
  'marketplace_enabled',
  'community_enabled',
]

export async function POST(request) {
  try {
    const { estate_id, feature, value } = await request.json()
    if (!estate_id) return NextResponse.json({ error: 'estate_id required' }, { status: 400 })
    if (!ALLOWED_FEATURES.includes(feature)) {
      return NextResponse.json({ error: 'invalid feature' }, { status: 400 })
    }

    const admin = createAdminClient()
    await getOrCreateEstateFeatures(admin, estate_id)

    const { data: rows, error } = await admin
      .from('estate_features')
      .update({ [feature]: !!value })
      .eq('estate_id', estate_id)
      .select()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const data = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
    if (!data) {
      return NextResponse.json(
        { error: 'No estate_features row to update (possibly RLS or missing initial row)' },
        { status: 500 },
      )
    }
    return NextResponse.json({ success: true, features: data })
  } catch (err) {
    console.error('[superadmin/features] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

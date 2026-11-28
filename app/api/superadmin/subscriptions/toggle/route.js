// POST /api/superadmin/subscriptions/toggle
// Body: { estate_id, action: 'suspend' | 'activate' }
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireSuperadminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    // Superadmin only: verify the caller's session and role before any privileged work.
    const authCtx = await requireSuperadminContext(await createClient())
    if (authCtx.error) return NextResponse.json({ error: authCtx.error }, { status: authCtx.status })

    const { estate_id, action } = await request.json()
    if (!estate_id) return NextResponse.json({ error: 'estate_id required' }, { status: 400 })
    if (!['suspend', 'activate'].includes(action)) {
      return NextResponse.json({ error: 'invalid action' }, { status: 400 })
    }

    const admin = createAdminClient()

    // Find latest subscription for the estate.
    const { data: sub } = await admin
      .from('estate_subscriptions')
      .select('*')
      .eq('estate_id', estate_id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!sub) return NextResponse.json({ error: 'No subscription found' }, { status: 404 })

    const newStatus = action === 'suspend' ? 'suspended' : 'active'
    const { data: updatedRows, error } = await admin
      .from('estate_subscriptions')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', sub.id)
      .select()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const updated = Array.isArray(updatedRows) && updatedRows.length > 0 ? updatedRows[0] : null
    if (!updated) {
      return NextResponse.json(
        { error: 'Subscription update returned no rows (possibly RLS or concurrent change)' },
        { status: 500 },
      )
    }
    return NextResponse.json({ success: true, subscription: updated })
  } catch (err) {
    console.error('[superadmin/subscriptions/toggle] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/admin/subscription/toggle-renew
// Body: {} -- toggles auto_renew on the active subscription.
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function POST() {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const admin = createAdminClient()
    const { data: sub } = await admin
      .from('estate_subscriptions')
      .select('*')
      .eq('estate_id', ctx.estateId)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!sub) {
      return NextResponse.json({ error: 'No active subscription' }, { status: 404 })
    }

    const { data: updated, error } = await admin
      .from('estate_subscriptions')
      .update({ auto_renew: !sub.auto_renew })
      .eq('id', sub.id)
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true, subscription: updated })
  } catch (err) {
    console.error('[toggle-renew] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

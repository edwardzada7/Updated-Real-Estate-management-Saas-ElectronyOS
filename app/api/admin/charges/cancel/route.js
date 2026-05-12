// POST /api/admin/charges/cancel
// Body: { charge_id: string, reason: string }
// Soft-cancels the charge: sets cancelled=true, status='cancelled',
// cancelled_reason, cancelled_at. Cancelled charges remain in history
// but do NOT count as pending debt (the resident dashboard already
// filters by status='pending').
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const { charge_id, reason } = await request.json()
    if (!charge_id) return NextResponse.json({ error: 'charge_id is required' }, { status: 400 })

    const admin = createAdminClient()

    // Validate the charge belongs to this admin's estate and isn't paid.
    const { data: charge, error: cErr } = await admin
      .from('charges')
      .select('id, estate_id, status, cancelled')
      .eq('id', charge_id)
      .single()
    if (cErr || !charge) return NextResponse.json({ error: 'Charge not found' }, { status: 404 })
    if (charge.estate_id !== ctx.estateId) {
      return NextResponse.json({ error: 'Charge does not belong to your estate' }, { status: 403 })
    }
    if (charge.status === 'paid') {
      return NextResponse.json({ error: 'Cannot cancel a paid charge' }, { status: 400 })
    }
    if (charge.cancelled) {
      return NextResponse.json({ error: 'Charge is already cancelled' }, { status: 400 })
    }

    const { data: updated, error } = await admin
      .from('charges')
      .update({
        cancelled: true,
        cancelled_reason: (reason || '').toString().slice(0, 500) || 'Cancelled by admin',
        cancelled_at: new Date().toISOString(),
        status: 'cancelled',
      })
      .eq('id', charge_id)
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true, charge: updated })
  } catch (err) {
    console.error('[charges/cancel] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

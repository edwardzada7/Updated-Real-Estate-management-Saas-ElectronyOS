// GET /api/admin/residents/[id]/financial-profile
// Returns comprehensive financial profile for a single resident.
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request, { params }) {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const { id: residentId } = params
    if (!residentId) return NextResponse.json({ error: 'resident id required' }, { status: 400 })

    const admin = createAdminClient()

    const { data: resident, error: rErr } = await admin
      .from('profiles')
      .select('id, full_name, email, phone, house_number, street_name, role, estate_id, created_at')
      .eq('id', residentId)
      .single()
    if (rErr || !resident) return NextResponse.json({ error: 'Resident not found' }, { status: 404 })
    if (resident.estate_id !== ctx.estateId) {
      return NextResponse.json({ error: 'Resident not in your estate' }, { status: 403 })
    }

    const [
      { data: charges },
      { data: payments },
      { data: tokens },
      { data: billing_plan },
    ] = await Promise.all([
      admin.from('charges')
        .select('id, title, amount, status, cancelled, cancelled_reason, due_date, grace_end_date, created_at, billing_period, auto_generated')
        .eq('user_id', residentId)
        .eq('estate_id', ctx.estateId)
        .order('created_at', { ascending: false }),
      admin.from('payments')
        .select('id, amount, reference, status, metadata, created_at')
        .eq('user_id', residentId)
        .eq('estate_id', ctx.estateId)
        .order('created_at', { ascending: false }),
      admin.from('electricity_tokens')
        .select('id, amount, units, token, payment_reference, created_at')
        .eq('user_id', residentId)
        .order('created_at', { ascending: false })
        .limit(50),
      admin.from('resident_billing_plans')
        .select('*')
        .eq('user_id', residentId)
        .eq('estate_id', ctx.estateId)
        .maybeSingle(),
    ])

    const activeCharges = (charges || []).filter(c => !c.cancelled)
    const pending = activeCharges.filter(c => c.status === 'pending')
    const paid = activeCharges.filter(c => c.status === 'paid')
    const now = new Date()

    const summary = {
      total_outstanding: pending.reduce((s, c) => s + (parseFloat(c.amount) || 0), 0),
      overdue_amount: pending
        .filter(c => c.grace_end_date && new Date(c.grace_end_date) < now)
        .reduce((s, c) => s + (parseFloat(c.amount) || 0), 0),
      total_paid_lifetime: paid.reduce((s, c) => s + (parseFloat(c.amount) || 0), 0),
      total_payments: (payments || []).filter(p => p.status === 'success').length,
      total_electricity_purchases: (tokens || []).length,
      total_electricity_amount: (tokens || []).reduce((s, t) => s + (parseFloat(t.amount) || 0), 0),
      charges_count: activeCharges.length,
    }

    return NextResponse.json({
      resident,
      summary,
      charges: charges || [],
      payments: payments || [],
      electricity_tokens: tokens || [],
      billing_plan: billing_plan || null,
    })
  } catch (err) {
    console.error('[resident financial-profile] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

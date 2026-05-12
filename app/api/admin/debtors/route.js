// GET /api/admin/debtors?search=&status=all|overdue|grace|current
// Returns residents with outstanding active charges (excludes cancelled).
// Each row includes computed outstanding amount, last payment date,
// billing plan, status badge.
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const { searchParams } = new URL(request.url)
    const search = (searchParams.get('search') || '').trim().toLowerCase()
    const statusFilter = searchParams.get('status') || 'all'
    const include_zero = searchParams.get('include_zero') === '1'

    const admin = createAdminClient()
    const estateId = ctx.estateId

    // 1. All residents in this estate
    const { data: residents } = await admin
      .from('profiles')
      .select('id, full_name, email, phone, house_number, street_name, role, created_at')
      .eq('estate_id', estateId)
      .eq('role', 'resident')

    // 2. All active (non-cancelled) charges for this estate
    const { data: charges } = await admin
      .from('charges')
      .select('id, user_id, amount, status, cancelled, grace_end_date, due_date, created_at')
      .eq('estate_id', estateId)

    const activeCharges = (charges || []).filter(c => !c.cancelled && c.status !== 'cancelled')

    // 3. Last payment per user — from payments table (best-effort)
    let lastPaymentByUser = {}
    try {
      const { data: payments } = await admin
        .from('payments')
        .select('user_id, created_at, status')
        .eq('estate_id', estateId)
        .eq('status', 'success')
        .order('created_at', { ascending: false })
      for (const p of payments || []) {
        if (!lastPaymentByUser[p.user_id]) lastPaymentByUser[p.user_id] = p.created_at
      }
    } catch {}

    // 4. Billing plan per user
    let plansByUser = {}
    try {
      const { data: bps } = await admin
        .from('resident_billing_plans')
        .select('user_id, billing_cycle, auto_charge_enabled, exempt_from_auto_charge, paused, title, service_charge_amount')
        .eq('estate_id', estateId)
      for (const bp of bps || []) plansByUser[bp.user_id] = bp
    } catch {}

    const now = new Date()

    // Build debtor rows
    const rows = []
    for (const r of residents || []) {
      const userCharges = activeCharges.filter(c => c.user_id === r.id && c.status === 'pending')
      const outstanding = userCharges.reduce((s, c) => s + (parseFloat(c.amount) || 0), 0)

      // Determine status
      let computedStatus = 'current'
      const hasOverdue = userCharges.some(c => c.grace_end_date && new Date(c.grace_end_date) < now)
      const hasPending = userCharges.length > 0
      if (hasOverdue) computedStatus = 'overdue'
      else if (hasPending) computedStatus = 'grace'

      const row = {
        user_id: r.id,
        full_name: r.full_name,
        email: r.email,
        phone: r.phone || null,
        house_number: r.house_number || null,
        street_name: r.street_name || null,
        outstanding_amount: outstanding,
        charges_count: userCharges.length,
        last_payment_date: lastPaymentByUser[r.id] || null,
        billing_plan: plansByUser[r.id] || null,
        status: computedStatus,
      }

      // Filter by status
      if (statusFilter !== 'all' && row.status !== statusFilter) continue
      // Filter by include_zero
      if (!include_zero && outstanding <= 0) continue
      // Search
      if (search) {
        const hay = `${r.full_name || ''} ${r.email || ''} ${r.phone || ''} ${r.house_number || ''}`.toLowerCase()
        if (!hay.includes(search)) continue
      }
      rows.push(row)
    }

    // Sort by outstanding desc
    rows.sort((a, b) => b.outstanding_amount - a.outstanding_amount)

    const summary = {
      total_debtors: rows.length,
      total_outstanding: rows.reduce((s, r) => s + r.outstanding_amount, 0),
      overdue_count: rows.filter(r => r.status === 'overdue').length,
      grace_count: rows.filter(r => r.status === 'grace').length,
    }

    return NextResponse.json({ rows, summary })
  } catch (err) {
    console.error('[debtors] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

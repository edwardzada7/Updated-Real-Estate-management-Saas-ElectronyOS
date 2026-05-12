// GET /api/admin/financial-insights
// Comprehensive financial metrics for the admin dashboard.
// Returns 8 metrics + monthly trend data.
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminContext, getOrCreateEstateWallet } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const admin = createAdminClient()
    const estateId = ctx.estateId

    // Charges for this estate — exclude cancelled when computing debt
    const { data: charges } = await admin
      .from('charges')
      .select('id, user_id, amount, status, cancelled, title, created_at')
      .eq('estate_id', estateId)

    const activeCharges = (charges || []).filter(c => !c.cancelled && c.status !== 'cancelled')
    const pendingCharges = activeCharges.filter(c => c.status === 'pending')
    const paidCharges = activeCharges.filter(c => c.status === 'paid')

    const total_outstanding = pendingCharges.reduce((s, c) => s + (parseFloat(c.amount) || 0), 0)

    // Total paid this month
    const now = new Date()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const total_paid_this_month = paidCharges
      .filter(c => new Date(c.created_at) >= monthStart)
      .reduce((s, c) => s + (parseFloat(c.amount) || 0), 0)

    // Total residents owing
    const owingSet = new Set(pendingCharges.map(c => c.user_id).filter(Boolean))
    const total_residents_owing = owingSet.size

    // Collection rate = paid / (paid + pending) over the lifetime (excludes cancelled)
    const totalPaidAll = paidCharges.reduce((s, c) => s + (parseFloat(c.amount) || 0), 0)
    const denom = totalPaidAll + total_outstanding
    const collection_rate = denom > 0 ? Math.round((totalPaidAll / denom) * 100) : 0

    // Electricity revenue — sum from electricity_tokens for this estate
    let electricity_revenue = 0
    try {
      const { data: tokens } = await admin
        .from('electricity_tokens')
        .select('amount')
        .eq('estate_id', estateId)
      electricity_revenue = (tokens || []).reduce((s, t) => s + (parseFloat(t.amount) || 0), 0)
    } catch {}

    // Service charge revenue — paid charges with title containing 'Service'
    const service_charge_revenue = paidCharges
      .filter(c => (c.title || '').toLowerCase().includes('service'))
      .reduce((s, c) => s + (parseFloat(c.amount) || 0), 0)

    // Estate wallet — pending settlement + available balance
    const wallet = await getOrCreateEstateWallet(admin, estateId)
    const pending_settlement = parseFloat(wallet?.pending_balance || 0)
    const available_balance = parseFloat(wallet?.available_balance || 0)
    const total_earned = parseFloat(wallet?.total_earned || 0)
    const total_withdrawn = parseFloat(wallet?.total_withdrawn || 0)

    return NextResponse.json({
      estate_id: estateId,
      metrics: {
        total_outstanding,
        total_paid_this_month,
        total_residents_owing,
        collection_rate,
        electricity_revenue,
        service_charge_revenue,
        pending_settlement,
        available_balance,
        total_earned,
        total_withdrawn,
      },
      counts: {
        total_charges: activeCharges.length,
        pending_count: pendingCharges.length,
        paid_count: paidCharges.length,
      },
    })
  } catch (err) {
    console.error('[financial-insights] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

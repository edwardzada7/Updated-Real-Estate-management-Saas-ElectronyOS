// /api/admin/billing-plans
//
// GET  -> list residents in admin's estate, joined with their current
//         resident_billing_plans row (if any).
// PUT  -> upsert a billing plan for one resident.
//         Body: {
//           user_id, billing_cycle: 'monthly'|'quarterly'|'biannual'|'yearly',
//           service_charge_amount: number,
//           auto_charge_enabled: boolean,
//           exempt_from_auto_charge: boolean,
//           paused?: boolean,
//           title?: string
//         }
//
// NOTE: This only sets up the structure. No cron/background job is created.
// next_charge_date is computed on save so future automation can pick it up.
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const VALID_CYCLES = ['monthly', 'quarterly', 'biannual', 'yearly']

function computeNextChargeDate(cycle) {
  const next = new Date()
  const months = { monthly: 1, quarterly: 3, biannual: 6, yearly: 12 }[cycle] || 1
  next.setMonth(next.getMonth() + months)
  return next.toISOString()
}

export async function GET() {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const admin = createAdminClient()

    const { data: residents } = await admin
      .from('profiles')
      .select('id, full_name, email, house_number, street_name')
      .eq('estate_id', ctx.estateId)
      .eq('role', 'resident')
      .order('full_name', { ascending: true })

    const { data: plans } = await admin
      .from('resident_billing_plans')
      .select('*')
      .eq('estate_id', ctx.estateId)

    const planByUser = {}
    for (const p of plans || []) planByUser[p.user_id] = p

    return NextResponse.json({
      residents: (residents || []).map((r) => ({ ...r, billing_plan: planByUser[r.id] || null })),
    })
  } catch (err) {
    console.error('[admin/billing-plans GET] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request) {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const body = await request.json()
    const {
      user_id,
      billing_cycle = 'monthly',
      service_charge_amount = 0,
      auto_charge_enabled = true,
      exempt_from_auto_charge = false,
      paused = false,
      title = 'Service Charge',
    } = body || {}

    if (!user_id) return NextResponse.json({ error: 'user_id is required' }, { status: 400 })
    const cycle = String(billing_cycle).toLowerCase()
    if (!VALID_CYCLES.includes(cycle)) {
      return NextResponse.json({ error: 'Invalid billing_cycle' }, { status: 400 })
    }

    const admin = createAdminClient()

    // Validate the resident is in this admin's estate.
    const { data: target } = await admin
      .from('profiles')
      .select('id, estate_id, role')
      .eq('id', user_id)
      .single()
    if (!target || target.estate_id !== ctx.estateId || target.role !== 'resident') {
      return NextResponse.json({ error: 'Resident not found in your estate' }, { status: 404 })
    }

    // Find existing plan to decide insert/update.
    const { data: existing } = await admin
      .from('resident_billing_plans')
      .select('id')
      .eq('user_id', user_id)
      .eq('estate_id', ctx.estateId)
      .maybeSingle()

    const payload = {
      user_id,
      estate_id: ctx.estateId,
      billing_cycle: cycle,
      service_charge_amount: Number(service_charge_amount) || 0,
      auto_charge_enabled: !!auto_charge_enabled,
      exempt_from_auto_charge: !!exempt_from_auto_charge,
      paused: !!paused,
      title: title || 'Service Charge',
      next_charge_date: computeNextChargeDate(cycle),
    }

    // Helper: retry without optional columns when the DB hasn't been migrated yet.
    const stripOptional = (obj) => {
      const { paused: _p, title: _t, ...rest } = obj
      return rest
    }

    const writeWithFallback = async (op, table, base, matchId) => {
      const tryOne = async (data) => {
        if (op === 'update') {
          return admin.from(table).update(data).eq('id', matchId).select().single()
        }
        return admin.from(table).insert(data).select().single()
      }
      let { data, error } = await tryOne(base)
      if (error && /paused|title/.test(error.message || '')) {
        console.warn('[billing-plans] retrying without optional columns:', error.message)
        ;({ data, error } = await tryOne(stripOptional(base)))
      }
      return { data, error }
    }

    let result
    if (existing) {
      const { data, error } = await writeWithFallback('update', 'resident_billing_plans', payload, existing.id)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      result = data
    } else {
      const { data, error } = await writeWithFallback('insert', 'resident_billing_plans', payload, null)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      result = data
    }

    return NextResponse.json({ success: true, plan: result })
  } catch (err) {
    console.error('[admin/billing-plans PUT] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

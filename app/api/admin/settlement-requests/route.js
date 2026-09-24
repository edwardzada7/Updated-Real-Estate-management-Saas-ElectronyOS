// GET  /api/admin/settlement-requests  — list this estate's settlement requests
// POST /api/admin/settlement-requests  — create a new pending settlement request
//   body: { amount, bank_name?, account_number?, account_name?, note? }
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
    let requests = []
    try {
      const { data } = await admin
        .from('settlement_requests')
        .select('*')
        .eq('estate_id', ctx.estateId)
        .order('created_at', { ascending: false })
      requests = data || []
    } catch (e) {
      console.warn('[settlement-requests GET] table missing:', e.message)
    }
    return NextResponse.json({ requests })
  } catch (err) {
    console.error('[settlement-requests GET] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const body = await request.json().catch(() => ({}))
    const amount = parseFloat(body.amount)
    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Valid amount is required' }, { status: 400 })
    }

    const admin = createAdminClient()
    const wallet = await getOrCreateEstateWallet(admin, ctx.estateId)
    const avail = parseFloat(wallet?.available_balance || 0)
    const pending = parseFloat(wallet?.pending_balance || 0)
    // Allow settlement up to (available + pending). Real payout still manual.
    if (amount > (avail + pending)) {
      return NextResponse.json({
        error: `Amount exceeds combined balance (₦${(avail + pending).toFixed(2)})`,
      }, { status: 400 })
    }

    let inserted = null
    try {
      const { data, error } = await admin
        .from('settlement_requests')
        .insert({
          estate_id: ctx.estateId,
          requested_by: ctx.user.id,
          amount,
          bank_name: (body.bank_name || '').toString().slice(0, 120) || null,
          account_number: (body.account_number || '').toString().slice(0, 30) || null,
          account_name: (body.account_name || '').toString().slice(0, 120) || null,
          note: (body.note || '').toString().slice(0, 500) || null,
          status: 'pending',
        })
        .select()
      if (error) {
        return NextResponse.json({
          error: 'settlement_requests table missing. Run MIGRATION_V2.sql in Supabase first.',
          details: error.message,
        }, { status: 500 })
      }
      inserted = Array.isArray(data) && data.length > 0 ? data[0] : null
    } catch (e) {
      return NextResponse.json({
        error: 'settlement_requests table missing. Run MIGRATION_V2.sql in Supabase first.',
      }, { status: 500 })
    }

    return NextResponse.json({ success: true, request: inserted })
  } catch (err) {
    console.error('[settlement-requests POST] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

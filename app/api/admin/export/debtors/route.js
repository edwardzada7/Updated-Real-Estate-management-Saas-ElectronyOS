// GET /api/admin/export/debtors?format=csv (default csv)
// Exports the debtors list as CSV including estate name, generated date,
// applied filters, and a totals row.
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

function esc(v) {
  const s = v == null ? '' : String(v)
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export async function GET(request) {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const { searchParams } = new URL(request.url)
    const search = (searchParams.get('search') || '').trim().toLowerCase()
    const statusFilter = searchParams.get('status') || 'all'

    const admin = createAdminClient()
    const estateId = ctx.estateId

    const { data: estate } = await admin
      .from('estates')
      .select('name, address')
      .eq('id', estateId)
      .maybeSingle()

    const [{ data: residents }, { data: charges }, { data: payments }] = await Promise.all([
      admin.from('profiles')
        .select('id, full_name, email, phone, house_number, street_name')
        .eq('estate_id', estateId)
        .eq('role', 'resident'),
      admin.from('charges')
        .select('id, user_id, amount, status, cancelled, grace_end_date')
        .eq('estate_id', estateId),
      admin.from('payments')
        .select('user_id, created_at, status')
        .eq('estate_id', estateId)
        .eq('status', 'success'),
    ])

    const activeCharges = (charges || []).filter(c => !c.cancelled && c.status !== 'cancelled')
    const lastPaymentByUser = {}
    for (const p of (payments || []).sort((a,b) => new Date(b.created_at) - new Date(a.created_at))) {
      if (!lastPaymentByUser[p.user_id]) lastPaymentByUser[p.user_id] = p.created_at
    }

    const now = new Date()
    const rows = []
    for (const r of residents || []) {
      const userCharges = activeCharges.filter(c => c.user_id === r.id && c.status === 'pending')
      const outstanding = userCharges.reduce((s, c) => s + (parseFloat(c.amount) || 0), 0)
      if (outstanding <= 0) continue

      let status = 'current'
      const hasOverdue = userCharges.some(c => c.grace_end_date && new Date(c.grace_end_date) < now)
      if (hasOverdue) status = 'overdue'
      else status = 'grace'

      if (statusFilter !== 'all' && status !== statusFilter) continue
      if (search) {
        const hay = `${r.full_name || ''} ${r.email || ''} ${r.phone || ''} ${r.house_number || ''}`.toLowerCase()
        if (!hay.includes(search)) continue
      }

      rows.push({
        name: r.full_name,
        email: r.email,
        phone: r.phone || '',
        house: r.house_number || '',
        street: r.street_name || '',
        outstanding,
        charges: userCharges.length,
        last_payment: lastPaymentByUser[r.id] ? new Date(lastPaymentByUser[r.id]).toLocaleDateString() : '—',
        status,
      })
    }

    const totalOutstanding = rows.reduce((s, r) => s + r.outstanding, 0)
    const today = new Date().toLocaleString()

    const lines = [
      `Estate Debtors Report`,
      `Estate:,${esc(estate?.name || 'Unknown')}`,
      `Generated:,${esc(today)}`,
      `Filter Status:,${esc(statusFilter)}`,
      `Search:,${esc(search || '—')}`,
      `Total Debtors:,${rows.length}`,
      `Total Outstanding (NGN):,${totalOutstanding.toFixed(2)}`,
      ``,
      ['Name','Email','Phone','House','Street','Outstanding (NGN)','Pending Charges','Last Payment','Status'].map(esc).join(','),
      ...rows.map(r => [
        r.name, r.email, r.phone, r.house, r.street,
        r.outstanding.toFixed(2),
        r.charges,
        r.last_payment,
        r.status,
      ].map(esc).join(',')),
      ``,
      `TOTAL,,,,,${totalOutstanding.toFixed(2)},,,`,
    ]

    const csv = lines.join('\n')
    const filename = `debtors-${(estate?.name || 'estate').replace(/[^a-z0-9]+/gi, '_')}-${new Date().toISOString().slice(0,10)}.csv`

    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (err) {
    console.error('[export/debtors] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

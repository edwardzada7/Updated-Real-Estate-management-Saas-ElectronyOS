import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createClient()

    // 1. Verify authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Verify user is admin and get estate_id
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, estate_id')
      .eq('id', user.id)
      .single()

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 403 })
    }

    if (profile.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    if (!profile.estate_id) {
      return NextResponse.json({ error: 'No estate assigned' }, { status: 400 })
    }

    // 3. Fetch charges for this estate
    const { data: charges, error: chargesError } = await supabase
      .from('charges')
      .select('title, amount, status, created_at, due_date')
      .eq('estate_id', profile.estate_id)
      .order('created_at', { ascending: false })

    if (chargesError) {
      return NextResponse.json({ error: 'Failed to fetch charges' }, { status: 500 })
    }

    // 4. Build CSV
    const headers = ['Title', 'Amount', 'Status', 'Created Date', 'Due Date']
    const rows = (charges || []).map(c => [
      `"${(c.title || '').replace(/"/g, '""')}"`,
      c.amount ?? '',
      c.status ?? '',
      c.created_at ? new Date(c.created_at).toLocaleDateString() : '',
      c.due_date ? new Date(c.due_date).toLocaleDateString() : '',
    ].join(','))

    const csv = [headers.join(','), ...rows].join('\n')

    // 5. Return as downloadable CSV
    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="estate-report.csv"',
      },
    })
  } catch (err) {
    console.error('[Export] Error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

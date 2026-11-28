import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireSuperadminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET() {
  try {
    // Superadmin only: verify the caller's session and role before any privileged work.
    const authCtx = await requireSuperadminContext(await createClient())
    if (authCtx.error) return NextResponse.json({ error: authCtx.error }, { status: authCtx.status })

    const supabase = createAdminClient()

    const { data, error } = await supabase
      .from('estate_requests')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching estate requests:', error)
      return NextResponse.json({ error: 'Failed to fetch requests' }, { status: 500 })
    }

    const response = NextResponse.json({ requests: data || [] })
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate')
    return response
  } catch (error) {
    console.error('Superadmin requests error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

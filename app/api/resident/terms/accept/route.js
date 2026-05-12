// POST /api/resident/terms/accept
// Body: { terms_id?, version }
// Records acceptance with IP + UA and updates profile.terms_accepted_version.
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await request.json().catch(() => ({}))
    const version = parseInt(body.version || 0, 10)
    if (!version) return NextResponse.json({ error: 'version is required' }, { status: 400 })

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, estate_id, role')
      .eq('id', user.id)
      .single()
    if (!profile?.estate_id) {
      return NextResponse.json({ error: 'No estate assigned' }, { status: 400 })
    }

    const admin = createAdminClient()
    const now = new Date().toISOString()
    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || null
    const ua = request.headers.get('user-agent') || null

    // Best-effort acceptance log (handles missing table)
    try {
      await admin.from('resident_terms_acceptance').insert({
        user_id: user.id,
        estate_id: profile.estate_id,
        terms_id: body.terms_id || null,
        version,
        accepted_at: now,
        ip_address: ip,
        user_agent: ua,
      })
    } catch (e) {
      console.warn('[terms/accept] log table missing:', e.message)
    }

    // Update profile (canonical record)
    const { error } = await admin
      .from('profiles')
      .update({
        terms_accepted: true,
        terms_accepted_at: now,
        terms_accepted_version: version,
        last_terms_seen: now,
      })
      .eq('id', user.id)

    if (error) {
      console.error('[terms/accept] profile update error:', error.message)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, accepted_version: version, accepted_at: now })
  } catch (err) {
    console.error('[terms/accept] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

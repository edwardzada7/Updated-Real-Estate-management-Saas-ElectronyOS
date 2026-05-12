// GET /api/resident/terms/status
// Returns the current authenticated user's terms acceptance status:
//   - latest_version (current required version for their estate)
//   - has_accepted (whether they've accepted latest_version)
//   - terms_content (so client can render the modal)
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ authenticated: false, has_accepted: true }, { status: 200 })

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, role, estate_id, terms_accepted_version, terms_accepted_at')
      .eq('id', user.id)
      .single()

    if (!profile) return NextResponse.json({ authenticated: true, has_accepted: true }, { status: 200 })

    // Admins are excluded
    if (profile.role === 'admin' || profile.role === 'superadmin' || profile.role === 'security') {
      return NextResponse.json({ authenticated: true, has_accepted: true, exempt: true })
    }

    if (!profile.estate_id) {
      return NextResponse.json({ authenticated: true, has_accepted: true, no_estate: true })
    }

    const admin = createAdminClient()

    // Get latest version from estate_terms (preferred) or fall back to estates.rules
    let latestTerms = null
    try {
      const { data } = await admin
        .from('estate_terms')
        .select('id, version, title, content, require_acceptance, created_at')
        .eq('estate_id', profile.estate_id)
        .order('version', { ascending: false })
        .limit(1)
      latestTerms = (data && data[0]) || null
    } catch (e) {
      console.warn('[resident/terms/status] estate_terms missing:', e.message)
    }

    // Fallback to estates.rules if no versioned terms exist
    if (!latestTerms) {
      const { data: estate } = await admin
        .from('estates')
        .select('rules, rules_updated_at')
        .eq('id', profile.estate_id)
        .maybeSingle()
      if (estate?.rules && estate.rules.trim()) {
        latestTerms = {
          id: null,
          version: 1,
          title: 'Estate Rules & Terms',
          content: estate.rules,
          require_acceptance: true,
          created_at: estate.rules_updated_at || new Date().toISOString(),
        }
      }
    }

    if (!latestTerms) {
      return NextResponse.json({
        authenticated: true,
        has_accepted: true,
        no_terms: true,
      })
    }

    if (!latestTerms.require_acceptance) {
      return NextResponse.json({
        authenticated: true,
        has_accepted: true,
        latest_version: latestTerms.version,
        terms: latestTerms,
      })
    }

    const accepted = (profile.terms_accepted_version || 0) >= latestTerms.version

    return NextResponse.json({
      authenticated: true,
      has_accepted: accepted,
      latest_version: latestTerms.version,
      accepted_version: profile.terms_accepted_version || 0,
      accepted_at: profile.terms_accepted_at || null,
      terms: latestTerms,
    })
  } catch (err) {
    console.error('[resident/terms/status] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

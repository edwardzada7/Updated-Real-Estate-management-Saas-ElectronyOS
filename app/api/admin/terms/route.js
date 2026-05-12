// GET /api/admin/terms — list all versions for the admin's estate
// POST /api/admin/terms — create new version
//   body: { title?, content, require_acceptance? }
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const admin = createAdminClient()

    // Best-effort: handle missing table by returning empty list
    let terms = []
    let latest = null
    try {
      const { data, error } = await admin
        .from('estate_terms')
        .select('*')
        .eq('estate_id', ctx.estateId)
        .order('version', { ascending: false })
      if (!error) terms = data || []
    } catch (e) {
      console.warn('[admin/terms GET] estate_terms table may be missing:', e.message)
    }
    if (terms.length > 0) latest = terms[0]

    // Acceptance counts for latest version
    let acceptance_count = 0
    let total_residents = 0
    try {
      const { count: rc } = await admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('estate_id', ctx.estateId)
        .eq('role', 'resident')
      total_residents = rc || 0
    } catch {}
    if (latest) {
      try {
        const { count: ac } = await admin
          .from('resident_terms_acceptance')
          .select('id', { count: 'exact', head: true })
          .eq('estate_id', ctx.estateId)
          .eq('version', latest.version)
        acceptance_count = ac || 0
      } catch {}
    }

    return NextResponse.json({
      latest,
      versions: terms,
      acceptance_count,
      total_residents,
    })
  } catch (err) {
    console.error('[admin/terms GET] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const supabase = await createClient()
    const ctx = await requireAdminContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const body = await request.json().catch(() => ({}))
    const title = (body.title || 'Estate Rules & Terms').toString().slice(0, 200)
    const content = (body.content || '').toString()
    const require_acceptance = body.require_acceptance !== false

    if (!content.trim()) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 })
    }

    const admin = createAdminClient()

    // Find current latest version
    let nextVersion = 1
    try {
      const { data: existing } = await admin
        .from('estate_terms')
        .select('version')
        .eq('estate_id', ctx.estateId)
        .order('version', { ascending: false })
        .limit(1)
      if (existing && existing.length > 0) nextVersion = (existing[0].version || 0) + 1
    } catch (e) {
      return NextResponse.json(
        { error: 'estate_terms table missing. Run MIGRATION_V2.sql in Supabase.' },
        { status: 500 }
      )
    }

    const { data: inserted, error } = await admin
      .from('estate_terms')
      .insert({
        estate_id: ctx.estateId,
        version: nextVersion,
        title,
        content,
        require_acceptance,
        created_by: ctx.user.id,
      })
      .select()
      .single()

    if (error) {
      console.error('[admin/terms POST] insert error:', error.message)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Also mirror into estates.rules + rules_updated_at for backward compatibility
    try {
      await admin
        .from('estates')
        .update({ rules: content, rules_updated_at: new Date().toISOString() })
        .eq('id', ctx.estateId)
    } catch (e) {
      console.warn('[admin/terms] mirror to estates failed:', e.message)
    }

    return NextResponse.json({ success: true, terms: inserted })
  } catch (err) {
    console.error('[admin/terms POST] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

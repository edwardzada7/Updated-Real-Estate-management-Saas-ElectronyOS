import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireUserContext, requireAdminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const revalidate = 0

// GET: Fetch announcements for the caller's own estate
export async function GET(request) {
  try {
    const ctx = await requireUserContext(await createClient())
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
    if (!ctx.estateId) {
      return NextResponse.json({ error: 'No estate assigned' }, { status: 400 })
    }

    // A caller can only ever read their own estate's announcements. If an
    // estate_id is supplied it must match.
    const { searchParams } = new URL(request.url)
    const requested = searchParams.get('estate_id')
    if (requested && requested !== ctx.estateId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    const estate_id = ctx.estateId

    const supabase = createAdminClient()
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .eq('estate_id', estate_id)
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) {
      console.error('Fetch announcements error:', error)
      return NextResponse.json({ error: 'Failed to fetch announcements' }, { status: 500 })
    }

    const response = NextResponse.json({ announcements: data || [] })
    response.headers.set('Cache-Control', 'no-store')
    return response
  } catch (error) {
    console.error('Announcements GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST: Create a new announcement
export async function POST(request) {
  try {
    // Only an admin can post, and only to their own estate.
    const ctx = await requireAdminContext(await createClient())
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const { title, message } = await request.json()
    const estate_id = ctx.estateId

    if (!title || !message) {
      return NextResponse.json({ error: 'title and message are required' }, { status: 400 })
    }

    const supabase = createAdminClient()
    const { data, error } = await supabase
      .from('announcements')
      .insert({ estate_id, title: title.trim(), message: message.trim() })
      .select()
      .single()

    if (error) {
      console.error('Create announcement error:', error)
      return NextResponse.json({ error: 'Failed to create announcement' }, { status: 500 })
    }

    return NextResponse.json({ success: true, announcement: data })
  } catch (error) {
    console.error('Announcements POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

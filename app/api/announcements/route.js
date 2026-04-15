import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const revalidate = 0

// GET: Fetch announcements for an estate
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const estate_id = searchParams.get('estate_id')

    if (!estate_id) {
      return NextResponse.json({ error: 'estate_id required' }, { status: 400 })
    }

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
    const { estate_id, title, message } = await request.json()

    if (!estate_id || !title || !message) {
      return NextResponse.json({ error: 'estate_id, title, and message are required' }, { status: 400 })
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

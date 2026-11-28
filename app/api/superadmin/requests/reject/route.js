import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireSuperadminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    // Superadmin only: verify the caller's session and role before any privileged work.
    const authCtx = await requireSuperadminContext(await createClient())
    if (authCtx.error) return NextResponse.json({ error: authCtx.error }, { status: authCtx.status })

    const { request_id } = await request.json()

    if (!request_id) {
      return NextResponse.json({ error: 'Request ID is required' }, { status: 400 })
    }

    const supabase = createAdminClient()

    // Check request exists and is pending
    const { data: estateRequest, error: fetchError } = await supabase
      .from('estate_requests')
      .select('id, status')
      .eq('id', request_id)
      .single()

    if (fetchError || !estateRequest) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 })
    }

    if (estateRequest.status !== 'pending') {
      return NextResponse.json(
        { error: `Cannot reject a request with status: ${estateRequest.status}` },
        { status: 409 }
      )
    }

    // Update status to rejected
    const { error: updateError } = await supabase
      .from('estate_requests')
      .update({ status: 'rejected' })
      .eq('id', request_id)

    if (updateError) {
      console.error('Reject update error:', updateError)
      return NextResponse.json({ error: 'Failed to reject request' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: 'Request rejected',
    })
  } catch (error) {
    console.error('Reject request error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

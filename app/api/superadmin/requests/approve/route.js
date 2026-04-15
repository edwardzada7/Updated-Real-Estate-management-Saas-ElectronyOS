import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'
import { sendWelcomeEmail } from '@/lib/email'

export async function POST(request) {
  try {
    const { request_id, password } = await request.json()

    if (!request_id) {
      return NextResponse.json({ error: 'Request ID is required' }, { status: 400 })
    }

    if (!password || password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
    }

    const supabase = createAdminClient()

    // 1. FETCH REQUEST
    const { data: estateRequest, error: fetchError } = await supabase
      .from('estate_requests')
      .select('*')
      .eq('id', request_id)
      .single()

    if (fetchError || !estateRequest) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 })
    }

    if (estateRequest.status === 'approved') {
      return NextResponse.json({ error: 'Already approved' }, { status: 409 })
    }

    // 2. CREATE AUTH USER
    const { data: authData, error: authError } =
      await supabase.auth.admin.createUser({
        email: estateRequest.email,
        password,
        user_metadata: {
          full_name: estateRequest.estate_name,
          role: 'admin'
        }
      })

    if (authError) {
      return NextResponse.json(
        { error: authError.message },
        { status: 500 }
      )
    }

    const userId = authData.user.id

    // 3. CREATE ESTATE
    const { data: estateData, error: estateError } = await supabase
      .from('estates')
      .insert({
        name: estateRequest.estate_name,
        address: '',
        phone: estateRequest.phone,
        admin_id: userId
      })
      .select()
      .single()

    if (estateError) {
      await supabase.auth.admin.deleteUser(userId)

      return NextResponse.json(
        { error: estateError.message },
        { status: 500 }
      )
    }

    // 4. CREATE PROFILE
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert(
        {
          id: userId,
          email: estateRequest.email,
          full_name: estateRequest.estate_name,
          phone: estateRequest.phone,
          role: 'admin',
          estate_id: estateData.id,
          created_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      )

    if (profileError) {
      return NextResponse.json(
        { error: profileError.message },
        { status: 500 }
      )
    }

    // 5. UPDATE REQUEST
    await supabase
      .from('estate_requests')
      .update({ status: 'approved' })
      .eq('id', request_id)

    // 6. GENERATE RESET LINK (NOW CORRECT POSITION)
    const { data: linkData, error: linkError } =
      await supabase.auth.admin.generateLink({
        type: 'recovery',
        email: estateRequest.email
      })

    if (linkError) {
      console.error('Reset link error:', linkError)
    }

    const resetLink = linkData?.properties?.action_link

    // 7. SEND EMAIL
    if (resetLink) {
      await sendWelcomeEmail(
        estateRequest.email,
        resetLink,
        estateRequest.estate_name
      )
    }

    // 8. RESPONSE
    return NextResponse.json({
      success: true,
      message: 'Estate approved successfully',
      user_id: userId,
      estate_id: estateData.id
    })
  } catch (error) {
    console.error('Approve error:', error)

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

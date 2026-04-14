import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'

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

    // 1. Fetch the request
    const { data: estateRequest, error: fetchError } = await supabase
      .from('estate_requests')
      .select('*')
      .eq('id', request_id)
      .single()

    if (fetchError || !estateRequest) {
      console.error('Request fetch error:', fetchError)
      return NextResponse.json({ error: 'Request not found' }, { status: 404 })
    }

    if (estateRequest.status === 'approved') {
      return NextResponse.json({ error: 'This request has already been approved' }, { status: 409 })
    }

    // 2. Create auth user via admin API
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: estateRequest.email,
      password: password,
      email_confirm: true,
      user_metadata: {
        full_name: estateRequest.estate_name,
        role: 'admin',
      },
    })

    if (authError) {
      console.error('Auth user creation error:', authError)
      return NextResponse.json(
        { error: `Failed to create user: ${authError.message}` },
        { status: 500 }
      )
    }

    const userId = authData.user.id

    // 3. Create estate record
    const { data: estateData, error: estateError } = await supabase
      .from('estates')
      .insert({
        name: estateRequest.estate_name,
        address: '',
        phone: estateRequest.phone,
        admin_id: userId,
      })
      .select()
      .single()

    if (estateError) {
      console.error('Estate creation error:', estateError)
      // Cleanup: delete the auth user since estate creation failed
      await supabase.auth.admin.deleteUser(userId)
      return NextResponse.json(
        { error: `Failed to create estate: ${estateError.message}` },
        { status: 500 }
      )
    }

    // 4. Create profile with role = admin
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
          created_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )

    if (profileError) {
      console.error('Profile creation error:', profileError)
      return NextResponse.json(
        { error: `Failed to create profile: ${profileError.message}` },
        { status: 500 }
      )
    }

    // 5. Update request status to approved
    const { error: updateError } = await supabase
      .from('estate_requests')
      .update({ status: 'approved' })
      .eq('id', request_id)

    if (updateError) {
      console.error('Request update error:', updateError)
    }

    return NextResponse.json({
      success: true,
      message: 'Account created successfully',
      user_id: userId,
      estate_id: estateData.id,
    })
  } catch (error) {
    console.error('Approve request error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

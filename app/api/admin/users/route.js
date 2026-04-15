import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'
import { sendWelcomeEmail } from '@/lib/email'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    const body = await request.json()
    const {
      email,
      password,
      full_name,
      phone,
      role,
      estate_id,
      house_number,
      street_name
    } = body

    if (!email || !password || !full_name || !role || !estate_id) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    if (password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
    }

    if (!['resident', 'security'].includes(role)) {
      return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
    }

    if (role === 'resident' && (!house_number || !String(house_number).trim())) {
      return NextResponse.json(
        { error: 'House/Unit number is required for residents' },
        { status: 400 }
      )
    }

    const supabase = createAdminClient()

    // 1. CREATE AUTH USER
    const { data: authData, error: authError } =
      await supabase.auth.admin.createUser({
        email,
        password,
        user_metadata: {
          full_name,
          role
        }
      })

    if (authError) {
      console.error('Auth user creation error:', authError)
      return NextResponse.json({ error: authError.message }, { status: 500 })
    }

    const userId = authData.user.id

    // 2. CREATE PROFILE
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert(
        {
          id: userId,
          email,
          full_name: full_name.trim(),
          phone: phone || null,
          role,
          estate_id,
          house_number: house_number || null,
          street_name: street_name || null,
          created_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      )

    if (profileError) {
      console.error('Profile creation error:', profileError)
      await supabase.auth.admin.deleteUser(userId)

      return NextResponse.json(
        { error: 'Failed to create profile: ' + profileError.message },
        { status: 500 }
      )
    }

    // 3. GENERATE RESET LINK (NOW INSIDE FUNCTION)
    const { data: linkData, error: linkError } =
      await supabase.auth.admin.generateLink({
        type: 'recovery',
        email
      })

    if (linkError) {
      console.error('Reset link error:', linkError)
    }

    const resetLink = linkData?.properties?.action_link

    // 4. SEND EMAIL
    if (resetLink) {
      console.log('Sending welcome email...')
      await sendWelcomeEmail(email, resetLink, full_name)
    }

    // 5. RETURN SUCCESS
    return NextResponse.json({
      success: true,
      message: `${role === 'resident' ? 'Resident' : 'Security staff'} created successfully`,
      user_id: userId
    })
  } catch (error) {
    console.error('Create user error:', error)

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

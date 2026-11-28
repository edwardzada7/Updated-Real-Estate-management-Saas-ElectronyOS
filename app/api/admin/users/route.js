import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'
import { sendWelcomeEmail } from '@/lib/email'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    // Only an admin may create users, and only inside their own estate.
    const ctx = await requireAdminContext(await createClient())
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const body = await request.json()
    const {
      password,
      full_name,
      phone,
      role,
      house_number,
      street_name
    } = body
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    // Never trust a client-supplied estate_id: always use the admin's own estate.
    const estate_id = ctx.estateId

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

    // 1. CREATE AUTH USER — email_confirm: true auto-confirms email so user can login immediately
    console.log(`[AdminUsers] Creating auth user for: ${email}, role: ${role}`)
    const { data: authData, error: authError } =
      await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name,
          role
        }
      })

    if (authError) {
      console.error('[AdminUsers] Auth user creation error:', authError.message)
      return NextResponse.json({ error: authError.message }, { status: 500 })
    }

    const userId = authData.user.id
    console.log(`[AdminUsers] Auth user created successfully. ID: ${userId}`)

    // 2. CREATE PROFILE
    console.log(`[AdminUsers] Creating profile for user: ${userId}`)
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
      console.error('[AdminUsers] Profile creation error:', profileError.message)
      await supabase.auth.admin.deleteUser(userId)
      return NextResponse.json(
        { error: 'Failed to create profile: ' + profileError.message },
        { status: 500 }
      )
    }
    console.log(`[AdminUsers] Profile created successfully for user: ${userId}`)

    // 3. GENERATE RECOVERY LINK for password setup
    console.log(`[AdminUsers] Generating recovery link for: ${email}`)
    let resetLink = null
    try {
      const { data: linkData, error: linkError } =
        await supabase.auth.admin.generateLink({
          type: 'recovery',
          email
        })

      if (linkError) {
        console.error('[AdminUsers] Reset link generation error:', linkError.message)
      } else {
        resetLink = linkData?.properties?.action_link
        console.log(`[AdminUsers] Recovery link generated: ${resetLink ? 'YES' : 'NO'}`)
      }
    } catch (linkErr) {
      console.error('[AdminUsers] Exception generating reset link:', linkErr.message)
    }

    // 4. SEND WELCOME EMAIL (fail-safe — never breaks user creation)
    let emailResult = { success: false, error: 'No reset link available' }
    if (resetLink) {
      try {
        emailResult = await sendWelcomeEmail(email, resetLink, full_name)
        console.log(`[AdminUsers] Email result:`, JSON.stringify(emailResult))
      } catch (emailErr) {
        console.error('[AdminUsers] Exception sending email:', emailErr.message)
        emailResult = { success: false, error: emailErr.message }
      }
    } else {
      console.warn('[AdminUsers] Skipping email — no reset link was generated')
    }

    // 5. RETURN SUCCESS — user is created regardless of email outcome
    return NextResponse.json({
      success: true,
      message: `${role === 'resident' ? 'Resident' : 'Security staff'} created successfully`,
      user_id: userId,
      email_sent: emailResult.success,
      email_error: emailResult.success ? null : emailResult.error
    })
  } catch (error) {
    console.error('[AdminUsers] Unhandled error:', error.message || error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

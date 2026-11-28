import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireSuperadminContext } from '@/lib/server/features'
import { NextResponse } from 'next/server'
import { sendWelcomeEmail } from '@/lib/email'

export async function POST(request) {
  try {
    // Superadmin only: verify the caller's session and role before any privileged work.
    const authCtx = await requireSuperadminContext(await createClient())
    if (authCtx.error) return NextResponse.json({ error: authCtx.error }, { status: authCtx.status })

    const { request_id, password } = await request.json()

    if (!request_id) {
      return NextResponse.json({ error: 'Request ID is required' }, { status: 400 })
    }

    if (!password || password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
    }

    const supabase = createAdminClient()

    // 1. FETCH REQUEST
    console.log(`[Approve] Fetching estate request: ${request_id}`)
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

    // 2. CREATE AUTH USER — email_confirm: true so user can login immediately
    console.log(`[Approve] Creating auth user for: ${estateRequest.email}`)
    const { data: authData, error: authError } =
      await supabase.auth.admin.createUser({
        email: estateRequest.email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: estateRequest.estate_name,
          role: 'admin'
        }
      })

    if (authError) {
      console.error('[Approve] Auth user creation error:', authError.message)
      return NextResponse.json(
        { error: authError.message },
        { status: 500 }
      )
    }

    const userId = authData.user.id
    console.log(`[Approve] Auth user created. ID: ${userId}`)

    // 3. CREATE ESTATE
    console.log(`[Approve] Creating estate: ${estateRequest.estate_name}`)
    const { data: estateData, error: estateError } = await supabase
      .from('estates')
      .insert({
        name: estateRequest.estate_name,
        address: estateRequest.estate_address || '',
        phone: estateRequest.phone,
        admin_id: userId
      })
      .select()
      .single()

    if (estateError) {
      console.error('[Approve] Estate creation error:', estateError.message)
      await supabase.auth.admin.deleteUser(userId)
      return NextResponse.json(
        { error: estateError.message },
        { status: 500 }
      )
    }
    console.log(`[Approve] Estate created. ID: ${estateData.id}`)

    // 4. CREATE PROFILE
    console.log(`[Approve] Creating profile for user: ${userId}`)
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
      console.error('[Approve] Profile creation error:', profileError.message)
      return NextResponse.json(
        { error: profileError.message },
        { status: 500 }
      )
    }
    console.log(`[Approve] Profile created successfully`)

    // 5. UPDATE REQUEST STATUS
    await supabase
      .from('estate_requests')
      .update({ status: 'approved' })
      .eq('id', request_id)
    console.log(`[Approve] Request status updated to approved`)

    // 6. GENERATE RECOVERY LINK for password setup
    console.log(`[Approve] Generating recovery link for: ${estateRequest.email}`)
    let resetLink = null
    try {
      const { data: linkData, error: linkError } =
        await supabase.auth.admin.generateLink({
          type: 'recovery',
          email: estateRequest.email
        })

      if (linkError) {
        console.error('[Approve] Reset link generation error:', linkError.message)
      } else {
        resetLink = linkData?.properties?.action_link
        console.log(`[Approve] Recovery link generated: ${resetLink ? 'YES' : 'NO'}`)
      }
    } catch (linkErr) {
      console.error('[Approve] Exception generating reset link:', linkErr.message)
    }

    // 7. SEND WELCOME EMAIL (fail-safe — never breaks approval)
    let emailResult = { success: false, error: 'No reset link available' }
    if (resetLink) {
      try {
        emailResult = await sendWelcomeEmail(
          estateRequest.email,
          resetLink,
          estateRequest.estate_name
        )
        console.log(`[Approve] Email result:`, JSON.stringify(emailResult))
      } catch (emailErr) {
        console.error('[Approve] Exception sending email:', emailErr.message)
        emailResult = { success: false, error: emailErr.message }
      }
    } else {
      console.warn('[Approve] Skipping email — no reset link was generated')
    }

    // 8. RESPONSE — approval succeeds regardless of email
    return NextResponse.json({
      success: true,
      message: 'Estate approved successfully',
      user_id: userId,
      estate_id: estateData.id,
      email_sent: emailResult.success,
      email_error: emailResult.success ? null : emailResult.error
    })
  } catch (error) {
    console.error('[Approve] Unhandled error:', error.message || error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

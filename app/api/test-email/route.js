import { NextResponse } from 'next/server'
import { sendWelcomeEmail } from '@/lib/email'
import { createClient } from '@/lib/supabase/server'
import { requireSuperadminContext } from '@/lib/server/features'

export const dynamic = 'force-dynamic'

// Debug endpoint: superadmin only (it can send email to any address).
async function guard() {
  const ctx = await requireSuperadminContext(await createClient())
  return ctx.error ? NextResponse.json({ error: ctx.error }, { status: ctx.status }) : null
}

export async function GET(request) {
  const denied = await guard()
  if (denied) return denied
  const { searchParams } = new URL(request.url)
  const email = searchParams.get('email')

  if (!email) {
    return NextResponse.json(
      { error: 'Provide ?email=your@email.com query parameter' },
      { status: 400 }
    )
  }

  console.log(`[TestEmail] Test email requested for: ${email}`)

  const testLink = `${process.env.NEXT_PUBLIC_BASE_URL || 'https://example.com'}/auth/callback?type=recovery&token=test-token`

  try {
    const result = await sendWelcomeEmail(email, testLink, 'Test User')

    console.log(`[TestEmail] Result:`, JSON.stringify(result))

    return NextResponse.json({
      success: result.success,
      message: result.success
        ? `Test email sent to ${email}`
        : `Email send failed: ${result.error}`,
      details: {
        to: email,
        link_used: testLink,
        resend_api_key_set: !!process.env.RESEND_API_KEY,
        result
      }
    })
  } catch (err) {
    console.error('[TestEmail] Exception:', err.message || err)
    return NextResponse.json(
      {
        success: false,
        error: err.message || 'Unknown error',
        resend_api_key_set: !!process.env.RESEND_API_KEY
      },
      { status: 500 }
    )
  }
}

export async function POST(request) {
  const denied = await guard()
  if (denied) return denied
  try {
    const body = await request.json()
    const { email, name, link } = body

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    console.log(`[TestEmail POST] Sending to: ${email}`)

    const testLink = link || `${process.env.NEXT_PUBLIC_BASE_URL || 'https://example.com'}/auth/callback?type=recovery&token=test-token`

    const result = await sendWelcomeEmail(email, testLink, name || 'Test User')

    console.log(`[TestEmail POST] Result:`, JSON.stringify(result))

    return NextResponse.json({
      success: result.success,
      message: result.success
        ? `Email sent to ${email}`
        : `Email failed: ${result.error}`,
      details: result
    })
  } catch (err) {
    console.error('[TestEmail POST] Exception:', err.message || err)
    return NextResponse.json(
      { success: false, error: err.message || 'Unknown error' },
      { status: 500 }
    )
  }
}

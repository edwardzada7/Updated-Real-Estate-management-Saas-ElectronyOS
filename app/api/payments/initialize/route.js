import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireUserContext } from '@/lib/server/features'
import {
  MIN_ELECTRICITY_NAIRA,
  MAX_ELECTRICITY_NAIRA,
  resolveCallbackUrl,
} from '@/lib/server/payments'
import { NextResponse } from 'next/server'
import { v4 as uuidv4 } from 'uuid'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    const supabase = await createClient()
    const ctx = await requireUserContext(supabase)
    if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
    if (!ctx.estateId) {
      return NextResponse.json({ error: 'No estate assigned' }, { status: 400 })
    }

    const body = await request.json()
    const type = body.type === 'electricity' ? 'electricity' : 'charges'
    const admin = createAdminClient()

    // The server decides the amount and the tariff. Anything the browser sends
    // for these (amount for charges, metadata.*) is ignored.
    const metadata = { user_id: ctx.user.id, type }
    let amountNaira

    if (type === 'charges') {
      const { data: pending, error: pendingError } = await admin
        .from('charges')
        .select('amount')
        .eq('user_id', ctx.user.id)
        .eq('status', 'pending')
      if (pendingError) {
        return NextResponse.json({ error: 'Failed to load charges' }, { status: 500 })
      }
      amountNaira =
        Math.round(
          (pending || []).reduce((sum, c) => sum + (parseFloat(c.amount) || 0), 0) * 100
        ) / 100
      if (!(amountNaira > 0)) {
        return NextResponse.json({ error: 'You have no pending charges' }, { status: 400 })
      }
    } else {
      amountNaira = Math.round(Number(body.amount) * 100) / 100
      if (!Number.isFinite(amountNaira) || amountNaira < MIN_ELECTRICITY_NAIRA) {
        return NextResponse.json(
          { error: `Minimum electricity purchase is ₦${MIN_ELECTRICITY_NAIRA}` },
          { status: 400 }
        )
      }
      if (amountNaira > MAX_ELECTRICITY_NAIRA) {
        return NextResponse.json(
          { error: `Maximum electricity purchase is ₦${MAX_ELECTRICITY_NAIRA}` },
          { status: 400 }
        )
      }

      const { data: estate } = await admin
        .from('estates')
        .select('electricity_tariff')
        .eq('id', ctx.estateId)
        .single()
      const tariff = Number(estate?.electricity_tariff)
      if (!(tariff > 0)) {
        return NextResponse.json(
          { error: 'Estate electricity tariff not configured. Please contact admin.' },
          { status: 400 }
        )
      }
      metadata.tariff = tariff
      metadata.server_tariff = true
    }

    const amountKobo = Math.round(amountNaira * 100)
    const reference = `pay_${uuidv4().replace(/-/g, '').substring(0, 16)}`
    const callbackUrl = resolveCallbackUrl(request, body.callback_url)

    console.log('💳 Initializing payment:', { type, amount: amountNaira, reference })

    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        // Use the signed-in user's own email, not whatever the browser sent.
        email: ctx.user.email,
        amount: amountKobo,
        reference,
        callback_url: callbackUrl,
        metadata,
      }),
    })

    const result = await response.json()

    if (result.status) {
      console.log('✅ Payment initialized:', result.data.reference)
      return NextResponse.json({
        authorization_url: result.data.authorization_url,
        reference: result.data.reference,
      })
    }
    console.log('❌ Payment initialization failed:', result.message)
    return NextResponse.json({ error: result.message }, { status: 400 })
  } catch (error) {
    console.log('❌ Payment initialization error:', error)
    return NextResponse.json({ error: 'Failed to initialize payment' }, { status: 500 })
  }
}

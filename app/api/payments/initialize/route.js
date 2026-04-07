import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { v4 as uuidv4 } from 'uuid'

export async function POST(request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { email, amount, callback_url } = await request.json()

    if (!email || !amount) {
      return NextResponse.json({ error: 'Email and amount are required' }, { status: 400 })
    }

    const amountKobo = Math.round(amount * 100) // Convert to kobo
    const reference = `pay_${uuidv4().replace(/-/g, '').substring(0, 16)}`

    // Initialize Paystack transaction
    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        amount: amountKobo,
        reference,
        callback_url,
        metadata: {
          user_id: user.id
        }
      })
    })

    const result = await response.json()

    if (result.status) {
      return NextResponse.json({
        authorization_url: result.data.authorization_url,
        reference: result.data.reference
      })
    } else {
      return NextResponse.json({ error: result.message }, { status: 400 })
    }
  } catch (error) {
    console.log('Payment initialization error:', error)
    return NextResponse.json({ error: 'Failed to initialize payment' }, { status: 500 })
  }
}

import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { v4 as uuidv4 } from 'uuid'

export async function GET(request, { params }) {
  try {
    const { reference } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify payment with Paystack
    const response = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      headers: {
        'Authorization': `Bearer ${process.env.PAYSTACK_SECRET_KEY}`
      }
    })

    const result = await response.json()
    console.log('Paystack verification result:', result)

    if (result.status && result.data.status === 'success') {
      // Get user profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('id, estate_id')
        .eq('id', user.id)
        .single()

      if (!profile) {
        return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
      }

      const amountPaid = result.data.amount / 100 // Convert from kobo to naira

      // Mark all pending charges as paid
      const { error: updateError } = await supabase
        .from('charges')
        .update({ status: 'paid' })
        .eq('user_id', profile.id)
        .eq('status', 'pending')

      if (updateError) {
        console.log('Error updating charges:', updateError)
      }

      // Insert payment record
      const { error: paymentError } = await supabase
        .from('payments')
        .insert({
          id: uuidv4(),
          user_id: profile.id,
          estate_id: profile.estate_id,
          amount: amountPaid,
          reference: reference,
          status: 'success',
          created_at: new Date().toISOString()
        })

      if (paymentError) {
        console.log('Error inserting payment:', paymentError)
      }

      return NextResponse.json({
        status: 'success',
        message: 'Payment successful',
        amount: amountPaid
      })
    } else {
      return NextResponse.json({
        status: 'failed',
        message: 'Payment verification failed'
      })
    }
  } catch (error) {
    console.log('Payment verification error:', error)
    return NextResponse.json({ error: 'Failed to verify payment' }, { status: 500 })
  }
}

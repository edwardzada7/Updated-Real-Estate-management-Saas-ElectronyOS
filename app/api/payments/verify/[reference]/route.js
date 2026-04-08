import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { v4 as uuidv4 } from 'uuid'

export async function GET(request, { params }) {
  const { reference } = await params
  
  console.log('=== Payment Verification Started ===')
  console.log('Reference:', reference)
  
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      console.log('FAILED: No authenticated user')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    console.log('User ID:', user.id)

    // 1. Get user profile and estate_id
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, estate_id')
      .eq('id', user.id)
      .single()

    if (profileError || !profile) {
      console.log('FAILED: Profile not found', profileError)
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    }

    console.log('Profile estate_id:', profile.estate_id)

    // 2. Calculate expected amount from pending charges
    const { data: pendingCharges, error: chargesError } = await supabase
      .from('charges')
      .select('id, amount')
      .eq('user_id', profile.id)
      .eq('status', 'pending')

    if (chargesError) {
      console.log('FAILED: Error fetching charges', chargesError)
      return NextResponse.json({ error: 'Failed to fetch charges' }, { status: 500 })
    }

    const expectedAmount = pendingCharges.reduce((sum, charge) => sum + (parseFloat(charge.amount) || 0), 0)
    const expectedAmountKobo = Math.round(expectedAmount * 100)
    
    console.log('Expected amount (Naira):', expectedAmount)
    console.log('Expected amount (Kobo):', expectedAmountKobo)
    console.log('Pending charges count:', pendingCharges.length)

    // 3. Verify payment with Paystack using SECRET KEY
    console.log('Calling Paystack verify endpoint...')
    
    const paystackResponse = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      headers: {
        'Authorization': `Bearer ${process.env.PAYSTACK_SECRET_KEY}`
      }
    })

    const paystackResult = await paystackResponse.json()
    
    console.log('Paystack response status:', paystackResult.status)
    console.log('Paystack data status:', paystackResult.data?.status)
    console.log('Paystack amount (Kobo):', paystackResult.data?.amount)

    // 4. Validate Paystack response
    if (!paystackResult.status) {
      console.log('FAILED: Paystack verification failed - Invalid response')
      console.log('Paystack message:', paystackResult.message)
      return NextResponse.json({
        status: 'failed',
        message: 'Payment verification failed: Invalid response from payment provider'
      })
    }

    // 5. Check payment status is "success"
    if (paystackResult.data.status !== 'success') {
      console.log('FAILED: Payment status is not success')
      console.log('Actual status:', paystackResult.data.status)
      return NextResponse.json({
        status: 'failed',
        message: `Payment verification failed: Payment status is ${paystackResult.data.status}`
      })
    }

    // 6. Verify amount matches expected amount
    const paidAmountKobo = paystackResult.data.amount
    const paidAmountNaira = paidAmountKobo / 100

    // Allow 1 kobo tolerance for rounding
    if (Math.abs(paidAmountKobo - expectedAmountKobo) > 1) {
      console.log('FAILED: Amount mismatch')
      console.log('Paid (Kobo):', paidAmountKobo)
      console.log('Expected (Kobo):', expectedAmountKobo)
      console.log('Difference:', Math.abs(paidAmountKobo - expectedAmountKobo))
      
      // Log failed attempt
      await supabase.from('payment_logs').insert({
        id: uuidv4(),
        user_id: profile.id,
        reference: reference,
        expected_amount: expectedAmount,
        paid_amount: paidAmountNaira,
        status: 'failed',
        reason: 'Amount mismatch',
        created_at: new Date().toISOString()
      }).catch(err => console.log('Log insert error:', err))

      return NextResponse.json({
        status: 'failed',
        message: 'Payment verification failed: Amount mismatch'
      })
    }

    console.log('✓ Payment verified successfully')
    console.log('Amount paid:', paidAmountNaira)

    // 7. Check if this reference was already processed
    const { data: existingPayment } = await supabase
      .from('payments')
      .select('id')
      .eq('reference', reference)
      .single()

    if (existingPayment) {
      console.log('Payment already processed for this reference')
      return NextResponse.json({
        status: 'success',
        message: 'Payment already processed',
        amount: paidAmountNaira
      })
    }

    // 8. Mark all pending charges as paid
    const chargeIds = pendingCharges.map(c => c.id)
    
    const { error: updateError } = await supabase
      .from('charges')
      .update({ status: 'paid' })
      .in('id', chargeIds)

    if (updateError) {
      console.log('ERROR: Failed to update charges', updateError)
      // Still continue to record payment
    } else {
      console.log('✓ Charges marked as paid:', chargeIds.length)
    }

    // 9. Insert payment record
    const { error: paymentError } = await supabase
      .from('payments')
      .insert({
        id: uuidv4(),
        user_id: profile.id,
        estate_id: profile.estate_id,
        amount: paidAmountNaira,
        reference: reference,
        status: 'success',
        created_at: new Date().toISOString()
      })

    if (paymentError) {
      console.log('ERROR: Failed to insert payment record', paymentError)
    } else {
      console.log('✓ Payment record created')
    }

    // 10. Insert payment success notification
    const formattedAmount = new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(paidAmountNaira).replace('NGN', '₦')

    const { error: notificationError } = await supabase
      .from('notifications')
      .insert({
        user_id: profile.id,
        title: 'Payment Successful',
        message: `Your payment of ${formattedAmount} was successful`,
        type: 'payment',
        link: '/resident/dashboard',
        metadata: {
          amount: paidAmountNaira,
          reference: reference,
          charges_paid: chargeIds.length
        },
        read: false,
        created_at: new Date().toISOString()
      })

    if (notificationError) {
      console.log('ERROR: Failed to insert notification', notificationError)
    } else {
      console.log('✓ Payment notification created')
    }

    console.log('=== Payment Verification Complete ===')

    return NextResponse.json({
      status: 'success',
      message: 'Payment successful',
      amount: paidAmountNaira
    })

  } catch (error) {
    console.log('=== Payment Verification Error ===')
    console.log('Error:', error)
    
    return NextResponse.json({ 
      status: 'failed',
      error: 'Failed to verify payment' 
    }, { status: 500 })
  }
}

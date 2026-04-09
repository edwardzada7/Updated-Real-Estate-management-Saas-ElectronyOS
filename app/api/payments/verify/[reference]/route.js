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

    // 2. Verify payment with Paystack using SECRET KEY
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
    console.log('Payment type:', paystackResult.data?.metadata?.type)

    // 3. Validate Paystack response
    if (!paystackResult.status) {
      console.log('FAILED: Paystack verification failed - Invalid response')
      console.log('Paystack message:', paystackResult.message)
      return NextResponse.json({
        status: 'failed',
        message: 'Payment verification failed: Invalid response from payment provider'
      })
    }

    // 4. Check payment status is "success"
    if (paystackResult.data.status !== 'success') {
      console.log('FAILED: Payment status is not success')
      console.log('Actual status:', paystackResult.data.status)
      return NextResponse.json({
        status: 'failed',
        message: `Payment verification failed: Payment status is ${paystackResult.data.status}`
      })
    }

    const paidAmountKobo = paystackResult.data.amount
    const paidAmountNaira = paidAmountKobo / 100
    const paymentType = paystackResult.data.metadata?.type || 'charges'

    // 5. For charges payment, validate amount matches pending charges
    if (paymentType === 'charges') {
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

      // Verify amount matches expected amount (allow 1 kobo tolerance)
      if (Math.abs(paidAmountKobo - expectedAmountKobo) > 1) {
        console.log('FAILED: Amount mismatch')
        console.log('Paid (Kobo):', paidAmountKobo)
        console.log('Expected (Kobo):', expectedAmountKobo)
        
        return NextResponse.json({
          status: 'failed',
          message: 'Payment verification failed: Amount mismatch'
        })
      }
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

    // Handle different payment types
    if (paymentType === 'electricity') {
      console.log('🔌 Processing electricity payment...')
      
      // Get tariff from metadata (passed from frontend)
      const tariff = paystackResult.data.metadata?.tariff
      
      if (!tariff) {
        console.log('❌ Tariff not found in payment metadata')
        return NextResponse.json({
          status: 'failed',
          message: 'Electricity tariff not provided in payment'
        })
      }

      // Calculate units using paid amount and tariff
      const units = paidAmountNaira / tariff
      console.log('💡 Units calculated:', units, '(Amount:', paidAmountNaira, '/ Tariff:', tariff, ')')

      // Generate electricity token (12-digit number)
      const token = String(Math.floor(100000000000 + Math.random() * 900000000000))
      console.log('🔑 Generated token:', token)

      // Insert electricity token
      const { error: tokenError } = await supabase
        .from('electricity_tokens')
        .insert({
          id: uuidv4(),
          user_id: profile.id,
          estate_id: profile.estate_id,
          amount: paidAmountNaira,
          units: units,
          token: token,
          payment_reference: reference,
          created_at: new Date().toISOString()
        })

      if (tokenError) {
        console.log('❌ Failed to create electricity token:', tokenError)
        return NextResponse.json({
          status: 'failed',
          message: 'Failed to generate electricity token',
          error: tokenError.message
        }, { status: 500 })
      }

      console.log('✅ Electricity token created in database')

      // Insert payment record
      const { error: paymentError } = await supabase
        .from('payments')
        .insert({
          id: uuidv4(),
          user_id: profile.id,
          estate_id: profile.estate_id,
          amount: paidAmountNaira,
          reference: reference,
          status: 'success',
          metadata: { type: 'electricity', units, token, tariff },
          created_at: new Date().toISOString()
        })

      if (paymentError) {
        console.log('⚠️ Warning: Failed to insert payment record:', paymentError)
      } else {
        console.log('✅ Payment record created')
      }

      // Create notification
      const formattedAmount = new Intl.NumberFormat('en-NG', {
        style: 'currency',
        currency: 'NGN',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(paidAmountNaira).replace('NGN', '₦')

      const { error: notifError } = await supabase
        .from('notifications')
        .insert({
          user_id: profile.id,
          title: 'Electricity Token Generated',
          message: `Token: ${token} | Units: ${units.toFixed(2)} | Amount: ${formattedAmount}`,
          type: 'electricity',
          link: '/resident/dashboard',
          metadata: { token, units, amount: paidAmountNaira },
          read: false,
          created_at: new Date().toISOString()
        })

      if (notifError) {
        console.log('⚠️ Warning: Failed to create notification:', notifError)
      } else {
        console.log('✅ Notification created')
      }

      console.log('=== Electricity Purchase Complete ===')

      return NextResponse.json({
        status: 'success',
        message: 'Electricity purchased successfully',
        amount: paidAmountNaira,
        token: token,
        units: units
      })

    } else {
      // Handle charges payment (existing logic)
      console.log('💰 Processing charges payment...')
      
      // Get pending charges again for processing
      const { data: pendingCharges } = await supabase
        .from('charges')
        .select('id, amount')
        .eq('user_id', profile.id)
        .eq('status', 'pending')
      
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
        metadata: { type: 'charges' },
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
    } // End of else block for charges payment

  } catch (error) {
    console.log('=== Payment Verification Error ===')
    console.log('Error:', error)
    
    return NextResponse.json({ 
      status: 'failed',
      error: 'Failed to verify payment' 
    }, { status: 500 })
  }
}

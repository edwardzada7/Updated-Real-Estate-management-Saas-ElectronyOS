import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { v4 as uuidv4 } from 'uuid'

// Platform fee charged on every successful resident payment (charges + electricity).
// Net amount goes to estate_wallets.pending_balance — NEVER auto-moved to
// available_balance. Settlement (manual approval or scheduled) will be added
// separately. The 1.5% fee is tracked in platform_earnings for revenue reporting.
const PLATFORM_FEE_RATE = 0.015

async function settlePaymentToEstateWallet(supabase, {
  estateId,
  paymentReference,
  transactionType, // 'charges' | 'electricity'
  grossAmount,
}) {
  if (!estateId || !grossAmount || grossAmount <= 0) return

  const platformFee = Math.round(grossAmount * PLATFORM_FEE_RATE * 100) / 100
  const netAmount = Math.round((grossAmount - platformFee) * 100) / 100

  // 1. Record the platform_earnings row (table may not yet exist pre-migration).
  try {
    const { error: peErr } = await supabase
      .from('platform_earnings')
      .insert({
        estate_id: estateId,
        payment_reference: paymentReference,
        transaction_type: transactionType,
        gross_amount: grossAmount,
        platform_fee: platformFee,
        net_amount: netAmount,
      })
    if (peErr) {
      console.warn('[wallet] platform_earnings insert skipped:', peErr.message)
    } else {
      console.log('[wallet] platform_earnings recorded:', { grossAmount, platformFee, netAmount })
    }
  } catch (e) {
    console.warn('[wallet] platform_earnings exception:', e.message)
  }

  // 2. Upsert estate_wallets and add net amount to pending_balance + total_earned.
  try {
    const { data: existing } = await supabase
      .from('estate_wallets')
      .select('*')
      .eq('estate_id', estateId)
      .maybeSingle()

    if (existing) {
      const newPending = Number(existing.pending_balance || 0) + netAmount
      const newTotalEarned = Number(existing.total_earned || 0) + netAmount
      const { error: updErr } = await supabase
        .from('estate_wallets')
        .update({
          pending_balance: newPending,
          total_earned: newTotalEarned,
        })
        .eq('id', existing.id)
      if (updErr) console.warn('[wallet] update failed:', updErr.message)
      else console.log('[wallet] credited pending_balance += ', netAmount)
    } else {
      const { error: insErr } = await supabase
        .from('estate_wallets')
        .insert({
          estate_id: estateId,
          available_balance: 0,
          pending_balance: netAmount,
          total_earned: netAmount,
          total_withdrawn: 0,
        })
      if (insErr) console.warn('[wallet] insert failed:', insErr.message)
      else console.log('[wallet] created with pending_balance =', netAmount)
    }
  } catch (e) {
    console.warn('[wallet] settlement exception:', e.message)
  }
}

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

      // Prepare token data for insert (only include fields that exist in DB)
      const tokenData = {
        user_id: profile.id,
        estate_id: profile.estate_id,
        amount: paidAmountNaira,
        units: units,
        token: token
      }
      
      console.log('💾 Inserting electricity token:', {
        user_id: tokenData.user_id,
        estate_id: tokenData.estate_id,
        amount: tokenData.amount,
        units: tokenData.units,
        token: tokenData.token
      })

      // Insert electricity token
      const { data: insertedToken, error: tokenError } = await supabase
        .from('electricity_tokens')
        .insert(tokenData)
        .select()

      if (tokenError) {
        console.log('❌ TOKEN INSERT ERROR:', tokenError)
        console.log('Error details:', {
          message: tokenError.message,
          details: tokenError.details,
          hint: tokenError.hint,
          code: tokenError.code
        })
        
        // Check if it's a schema error (table/column doesn't exist)
        if (tokenError.code === 'PGRST204' || tokenError.message?.includes('schema cache')) {
          return NextResponse.json({
            status: 'failed',
            message: 'Database not configured. Please run SQL migration to create electricity_tokens table.',
            error: 'Missing table or column in database',
            migration_required: true
          }, { status: 500 })
        }
        
        return NextResponse.json({
          status: 'failed',
          message: 'Failed to generate electricity token',
          error: tokenError.message,
          details: tokenError.details
        }, { status: 500 })
      }

      if (!insertedToken || insertedToken.length === 0) {
        console.log('❌ Token insert returned no data')
        return NextResponse.json({
          status: 'failed',
          message: 'Failed to verify token creation'
        }, { status: 500 })
      }

      console.log('✅ Electricity token created in database:', insertedToken[0])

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

      // === Wallet settlement: 1.5% fee -> platform_earnings, net -> pending_balance ===
      await settlePaymentToEstateWallet(supabase, {
        estateId: profile.estate_id,
        paymentReference: reference,
        transactionType: 'electricity',
        grossAmount: paidAmountNaira,
      })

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

    // === Wallet settlement: 1.5% fee -> platform_earnings, net -> pending_balance ===
    await settlePaymentToEstateWallet(supabase, {
      estateId: profile.estate_id,
      paymentReference: reference,
      transactionType: 'charges',
      grossAmount: paidAmountNaira,
    })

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

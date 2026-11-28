import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'
import {
  isValidReference,
  paystackVerify,
  applyPaystackTransaction,
} from '@/lib/server/payments'

export const dynamic = 'force-dynamic'

// Browser callback after Paystack checkout. The real work lives in
// applyPaystackTransaction (one atomic database transaction, idempotent), and
// the Paystack webhook calls the same code, so a payment is recorded even if
// the user closes the tab before this route runs.
export async function GET(request, { params }) {
  const { reference } = await params

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!isValidReference(reference)) {
      return NextResponse.json({ status: 'failed', message: 'Invalid reference' }, { status: 400 })
    }

    // Ask Paystack (server to server, with the secret key) what really happened.
    const paystackResult = await paystackVerify(reference)
    if (!paystackResult?.status || !paystackResult.data) {
      return NextResponse.json({
        status: 'failed',
        message: 'Payment verification failed: invalid response from payment provider',
      })
    }
    const tx = paystackResult.data

    // A user may only claim their own payment.
    if (tx.metadata?.user_id !== user.id) {
      return NextResponse.json(
        { status: 'failed', message: 'This payment does not belong to your account' },
        { status: 403 }
      )
    }

    const out = await applyPaystackTransaction(createAdminClient(), tx)

    switch (out.status) {
      case 'success':
        return NextResponse.json({
          status: 'success',
          message: out.token ? 'Electricity purchased successfully' : 'Payment successful',
          amount: out.amount,
          token: out.token,
          units: out.units,
        })
      case 'already_processed':
        return NextResponse.json({
          status: 'success',
          message: 'Payment already processed',
          amount: out.amount,
        })
      case 'needs_review':
        // Money was received but could not be applied automatically. It is
        // recorded for an admin to reconcile instead of being lost.
        return NextResponse.json({
          status: 'failed',
          needs_review: true,
          message:
            out.message ||
            'Your payment was received but needs manual review. Please contact your estate admin.',
        })
      case 'error':
        return NextResponse.json(
          { status: 'failed', message: out.message || 'Failed to process payment' },
          { status: 500 }
        )
      default:
        return NextResponse.json({
          status: 'failed',
          message: out.message || 'Payment verification failed',
        })
    }
  } catch (error) {
    console.log('=== Payment Verification Error ===', error)
    return NextResponse.json({ status: 'failed', error: 'Failed to verify payment' }, { status: 500 })
  }
}

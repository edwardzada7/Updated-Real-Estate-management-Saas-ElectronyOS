// POST /api/payments/webhook
//
// Paystack calls this server-to-server after a payment, so the payment is
// recorded even if the user closes the browser before the callback page runs.
// Configure it in the Paystack dashboard (Settings > API Keys & Webhooks):
//   https://<your-domain>/api/payments/webhook
//
// Security:
//   1. The request body is authenticated with an HMAC-SHA512 signature made
//      with your PAYSTACK_SECRET_KEY (x-paystack-signature header).
//   2. Even after the signature checks out, the transaction is re-fetched from
//      Paystack's verify API, so we never act on webhook contents alone.
//   3. Processing is idempotent: Paystack retries, and the browser callback may
//      process the same reference first. The second call is a harmless no-op.
import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  isValidReference,
  paystackVerify,
  applyPaystackTransaction,
} from '@/lib/server/payments'

export const dynamic = 'force-dynamic'

function signatureIsValid(rawBody, signature, secret) {
  const expected = crypto.createHmac('sha512', secret).update(rawBody).digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(signature || '', 'utf8')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export async function POST(request) {
  const secret = process.env.PAYSTACK_SECRET_KEY
  if (!secret) {
    console.error('[webhook] PAYSTACK_SECRET_KEY is not set')
    return NextResponse.json({ error: 'Not configured' }, { status: 500 })
  }

  // The signature covers the exact bytes Paystack sent, so read the raw text.
  const rawBody = await request.text()
  if (!signatureIsValid(rawBody, request.headers.get('x-paystack-signature'), secret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  let event
  try {
    event = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // Only successful charges matter here. Acknowledge everything else so
  // Paystack does not keep retrying events we do not handle.
  if (event?.event !== 'charge.success') {
    return NextResponse.json({ received: true, ignored: true })
  }

  const reference = event?.data?.reference
  if (!isValidReference(reference)) {
    return NextResponse.json({ received: true, ignored: true })
  }

  try {
    const verified = await paystackVerify(reference)
    if (!verified?.status || !verified.data) {
      // Could not confirm with Paystack right now: ask Paystack to retry.
      return NextResponse.json({ error: 'Could not verify transaction' }, { status: 500 })
    }

    const out = await applyPaystackTransaction(createAdminClient(), verified.data)

    // 'error' is a temporary/system problem: non-200 makes Paystack retry.
    if (out.status === 'error') {
      return NextResponse.json({ error: out.message }, { status: 500 })
    }

    // Everything else (success, already_processed, needs_review, or a payment
    // that is not ours / not applicable) is final: acknowledge with 200.
    console.log('[webhook] processed', reference, '->', out.status)
    return NextResponse.json({ received: true, status: out.status })
  } catch (err) {
    console.error('[webhook] error:', err.message)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

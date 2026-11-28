// Shared payment helpers used by:
//   - POST /api/payments/initialize        (starts a Paystack transaction)
//   - GET  /api/payments/verify/[reference] (browser callback)
//   - POST /api/payments/webhook            (Paystack server-to-server)
//
// Design rules:
//   * The server decides what a payment is worth. Amounts for charges and the
//     electricity tariff are read from the database, never from the browser.
//   * Everything that happens after a successful payment (record the payment,
//     mark charges paid, issue the electricity token, notify the user, credit
//     the estate wallet) runs inside ONE database transaction
//     (public.process_successful_payment), so it either all happens or none of
//     it does, and a reference can only ever be processed once.
//   * The verify route and the webhook can both fire for the same payment; the
//     database function makes the second one a harmless no-op.

import crypto from 'crypto'

export const MIN_ELECTRICITY_NAIRA = 100
export const MAX_ELECTRICITY_NAIRA = Number(process.env.MAX_ELECTRICITY_PURCHASE) || 500000

// Paystack references we generate look like "pay_<16 hex>". Accept only safe
// characters so a reference can never alter the verify URL we call.
export function isValidReference(reference) {
  return typeof reference === 'string' && /^[A-Za-z0-9_.=-]{6,100}$/.test(reference)
}

// 12-digit token from a cryptographically secure source (never Math.random).
export function generateElectricityToken() {
  return String(crypto.randomInt(100000000000, 1000000000000))
}

export async function paystackVerify(reference) {
  const res = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
      cache: 'no-store',
    }
  )
  return res.json()
}

// Only allow Paystack to send the user back to this app's own payment page.
export function resolveCallbackUrl(request, supplied) {
  const reqUrl = new URL(request.url)
  const proto =
    request.headers.get('x-forwarded-proto') || reqUrl.protocol.replace(':', '')
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')

  const allowed = new Set([reqUrl.origin])
  if (host) allowed.add(`${proto}://${host}`)
  let base = host ? `${proto}://${host}` : reqUrl.origin
  if (process.env.NEXT_PUBLIC_BASE_URL) {
    try {
      const configured = new URL(process.env.NEXT_PUBLIC_BASE_URL)
      allowed.add(configured.origin)
      base = configured.origin
    } catch {
      /* ignore a malformed NEXT_PUBLIC_BASE_URL */
    }
  }

  if (supplied) {
    try {
      const u = new URL(supplied)
      if (allowed.has(u.origin) && u.pathname === '/payment/callback') return u.toString()
    } catch {
      /* fall through to the default */
    }
  }
  return `${base}/payment/callback`
}

// Apply a successful Paystack transaction (the `data` object from Paystack's
// verify API or webhook). Safe to call more than once for the same reference.
//
// Returns { status, message?, amount?, token?, units?, charges_paid? } where
// status is one of: 'success' | 'already_processed' | 'needs_review' |
// 'failed' | 'error'. 'error' means a temporary/system problem worth retrying.
export async function applyPaystackTransaction(admin, tx) {
  if (!tx || tx.status !== 'success') {
    return { status: 'failed', message: `Payment status is ${tx?.status || 'unknown'}` }
  }
  if (tx.currency && tx.currency !== 'NGN') {
    return { status: 'failed', message: 'Unsupported currency' }
  }

  const meta = tx.metadata && typeof tx.metadata === 'object' ? tx.metadata : {}
  const userId = meta.user_id
  if (!userId) return { status: 'failed', message: 'Payment is not linked to a user' }

  const type = meta.type === 'electricity' ? 'electricity' : 'charges'

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id, estate_id')
    .eq('id', userId)
    .single()
  if (profileError || !profile) return { status: 'failed', message: 'Payer profile not found' }
  if (!profile.estate_id) return { status: 'failed', message: 'Payer has no estate' }

  const paidNaira = Number(tx.amount) / 100
  if (!Number.isFinite(paidNaira) || paidNaira <= 0) {
    return { status: 'failed', message: 'Invalid payment amount' }
  }

  let tariff = null
  if (type === 'electricity') {
    // initialize snapshots the tariff server-side into the transaction metadata
    // (server_tariff). Older in-flight transactions fall back to the estate's
    // current tariff. A tariff supplied by the browser is never trusted.
    if (meta.server_tariff === true && Number(meta.tariff) > 0) {
      tariff = Number(meta.tariff)
    } else {
      const { data: estate } = await admin
        .from('estates')
        .select('electricity_tariff')
        .eq('id', profile.estate_id)
        .single()
      tariff = Number(estate?.electricity_tariff) || null
    }
  }

  const { data, error } = await admin.rpc('process_successful_payment', {
    p_reference: tx.reference,
    p_user_id: profile.id,
    p_estate_id: profile.estate_id,
    p_amount: paidNaira,
    p_type: type,
    p_token: type === 'electricity' ? generateElectricityToken() : null,
    p_tariff: tariff,
  })

  if (error) {
    console.error('[payments] process_successful_payment failed:', error.message)
    // PGRST202 / 42883: the SQL function has not been installed yet.
    if (error.code === 'PGRST202' || error.code === '42883') {
      return {
        status: 'error',
        message:
          'Payment processing is not set up. Run security/02_payment_hardening.sql in Supabase.',
      }
    }
    return { status: 'error', message: 'Could not process payment. It will be retried.' }
  }

  return { amount: paidNaira, ...data }
}

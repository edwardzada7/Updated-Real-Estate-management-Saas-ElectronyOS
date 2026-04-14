'use client'

export const dynamic = 'force-dynamic'

import { useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'

function CallbackHandler() {
  const searchParams = useSearchParams()
  const router = useRouter()

  useEffect(() => {
    const reference = searchParams.get('reference')

    const verifyPayment = async () => {
      if (!reference) return

      try {
        const res = await fetch(`/api/payments/verify/${reference}`)
        const data = await res.json()

        console.log('Verification response:', data)

        if (data.status === 'success') {
          // Redirect to dashboard with success
          router.push('/resident/dashboard?payment=success')
        } else {
          router.push('/resident/dashboard?payment=failed')
        }
      } catch (err) {
        console.error('Verification error:', err)
        router.push('/resident/dashboard?payment=error')
      }
    }

    verifyPayment()
  }, [searchParams, router])

  return <p>Verifying payment...</p>
}

export default function Page() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <CallbackHandler />
    </Suspense>
  )
}

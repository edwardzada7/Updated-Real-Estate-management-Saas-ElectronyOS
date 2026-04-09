'use client'

import { useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'

function CallbackHandler() {
  const searchParams = useSearchParams()
  const router = useRouter()

  useEffect(() => {
    const reference = searchParams.get('reference')

    if (reference) {
      router.push(`/api/payments/verify/${reference}`)
    }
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

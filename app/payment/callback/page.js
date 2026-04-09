'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { CheckCircle, XCircle, Loader2 } from 'lucide-react'

export default function PaymentCallback() {
  const [status, setStatus] = useState('verifying')
  const [message, setMessage] = useState('Verifying payment...')
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const reference = searchParams.get('reference') || searchParams.get('trxref')

    if (reference) {
      fetch(`/api/payments/verify/${reference}`)
        .then(res => res.json())
        .then(data => {
          if (data.status === 'success') {
            setStatus('success')
            setMessage('Payment successful! Redirecting...')
            setTimeout(() => {
              window.location.href = '/resident/dashboard'
            }, 2000)
          } else {
            setStatus('failed')
            setMessage(data.message || 'Payment failed')
            setTimeout(() => {
              router.push('/resident/dashboard')
            }, 3000)
          }
        })
        .catch(err => {
          console.log('Verification error:', err)
          setStatus('failed')
          setMessage('Error verifying payment')
          setTimeout(() => {
            router.push('/resident/dashboard')
          }, 3000)
        })
    } else {
      setStatus('failed')
      setMessage('No payment reference found')
      setTimeout(() => {
        router.push('/resident/dashboard')
      }, 3000)
    }
  }, [searchParams, router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardContent className="pt-6">
          <div className="text-center">
            {status === 'verifying' && (
              <>
                <Loader2 className="h-16 w-16 text-primary mx-auto mb-4 animate-spin" />
                <h2 className="text-xl font-bold mb-2">Verifying Payment</h2>
              </>
            )}
            {status === 'success' && (
              <>
                <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
                <h2 className="text-xl font-bold text-green-800 mb-2">Payment Successful!</h2>
              </>
            )}
            {status === 'failed' && (
              <>
                <XCircle className="h-16 w-16 text-red-600 mx-auto mb-4" />
                <h2 className="text-xl font-bold text-red-800 mb-2">Payment Failed</h2>
              </>
            )}
            <p className="text-muted-foreground">{message}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

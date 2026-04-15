'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react'
import Logo from '@/components/logo'

export const dynamic = 'force-dynamic'

export default function RequestAccessPage() {
  const [estateName, setEstateName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [estateAddress, setEstateAddress] = useState('')
  const [representativeName, setRepresentativeName] = useState('')
  const [whatsappNumber, setWhatsappNumber] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/estate-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estate_name: estateName,
          email,
          phone,
          estate_address: estateAddress,
          representative_name: representativeName,
          whatsapp_number: whatsappNumber || null,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Something went wrong. Please try again.')
        setLoading(false)
        return
      }

      setSubmitted(true)
    } catch (err) {
      console.error('Submit error:', err)
      setError('Unable to submit request. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center auth-bg p-4 relative overflow-hidden">
        <div className="absolute top-1/4 -left-20 w-72 h-72 bg-indigo-600/20 rounded-full blur-3xl animate-pulse-glow" />
        <div className="absolute bottom-1/4 -right-20 w-72 h-72 bg-cyan-400/15 rounded-full blur-3xl animate-pulse-glow" style={{ animationDelay: '1.5s' }} />

        <div className="w-full max-w-md relative z-10 animate-slide-up">
          <div className="glass-card p-8 text-center">
            <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 className="h-8 w-8 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Request Submitted</h2>
            <p className="text-gray-500 leading-relaxed">
              Your request has been submitted. We will contact you shortly.
            </p>
            <div className="mt-6">
              <Link href="/login">
                <Button variant="outline" className="w-full rounded-xl h-11">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Sign In
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center auth-bg p-4 relative overflow-hidden">
      {/* Animated background orbs */}
      <div className="absolute top-1/4 -left-20 w-72 h-72 bg-indigo-600/20 rounded-full blur-3xl animate-pulse-glow" />
      <div className="absolute bottom-1/4 -right-20 w-72 h-72 bg-cyan-400/15 rounded-full blur-3xl animate-pulse-glow" style={{ animationDelay: '1.5s' }} />

      <div className="w-full max-w-md relative z-10 animate-slide-up">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <Logo size="lg" showTagline={true} />
        </div>

        <div className="glass-card p-8">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900">Request Access</h2>
            <p className="text-gray-500 mt-1">Submit your estate details to get started</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label className="text-gray-700">Estate Name</Label>
              <Input
                placeholder="e.g. Lekki Gardens Estate"
                value={estateName}
                onChange={(e) => setEstateName(e.target.value)}
                required
                disabled={loading}
                className="h-11 rounded-xl border-gray-200 bg-white/60 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-gray-700">Estate Address</Label>
              <Input
                placeholder="e.g. 15 Admiralty Way, Lekki Phase 1, Lagos"
                value={estateAddress}
                onChange={(e) => setEstateAddress(e.target.value)}
                required
                disabled={loading}
                className="h-11 rounded-xl border-gray-200 bg-white/60 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-gray-700">Representative Name</Label>
              <Input
                placeholder="Full name of authorized representative"
                value={representativeName}
                onChange={(e) => setRepresentativeName(e.target.value)}
                required
                disabled={loading}
                className="h-11 rounded-xl border-gray-200 bg-white/60 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-gray-700">Email</Label>
              <Input
                type="email"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
                className="h-11 rounded-xl border-gray-200 bg-white/60 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-gray-700">Phone</Label>
              <Input
                type="tel"
                placeholder="+234 800 000 0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                disabled={loading}
                className="h-11 rounded-xl border-gray-200 bg-white/60 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-gray-700">WhatsApp Number <span className="text-xs text-gray-400">(optional)</span></Label>
              <Input
                type="tel"
                placeholder="+234 800 000 0000"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                disabled={loading}
                className="h-11 rounded-xl border-gray-200 bg-white/60 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            <Button
              type="submit"
              className="w-full h-11 rounded-xl btn-gradient text-base"
              disabled={loading}
            >
              {loading ? 'Submitting...' : 'Submit Request'}
            </Button>
          </form>

          <p className="text-sm text-center text-gray-500 mt-6">
            Already have an account?{' '}
            <Link href="/login" className="text-indigo-600 hover:text-indigo-700 font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

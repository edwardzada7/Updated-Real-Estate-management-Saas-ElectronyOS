'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { LogIn, AlertCircle, Eye, EyeOff } from 'lucide-react'
import Logo from '@/components/logo'

export const dynamic = 'force-dynamic'

function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()

  useEffect(() => {
    const errorParam = searchParams.get('error')
    if (errorParam === 'no-profile') {
      setError('No profile found for this account. Please contact your estate administrator.')
    } else if (errorParam === 'invalid-role') {
      setError('Your account has an invalid role. Please contact your estate administrator.')
    } else if (errorParam === 'auth-code-error') {
      setError('Authentication failed. Please try again.')
    }
  }, [searchParams])

  const getUserProfile = async (userId) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('role, estate_id')
      .eq('id', userId)
      .single()

    if (error || !data) {
      console.error('Profile fetch error:', error)
      return null
    }

    return data
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        })

      if (signInError) {
        setError(signInError.message)
        setLoading(false)
        return
      }

      if (data.user) {
        const profile = await getUserProfile(data.user.id)

        if (!profile) {
          await supabase.auth.signOut()
          setError('No profile found for this account. Please contact your estate administrator.')
          setLoading(false)
          return
        }

        if (!profile.role) {
          await supabase.auth.signOut()
          setError('Your account role is not configured. Please contact your estate administrator.')
          setLoading(false)
          return
        }

        switch (profile.role) {
          case 'admin':
            router.push('/admin/dashboard')
            break
          case 'security':
            router.push('/security/scan')
            break
          case 'resident':
            router.push('/resident/dashboard')
            break
          case 'superadmin':
            router.push('/superadmin/requests')
            break
          default:
            await supabase.auth.signOut()
            setError(`Unknown role "${profile.role}". Please contact your estate administrator.`)
        }
      }
    } catch (err) {
      console.error('Login error:', err)
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center auth-bg p-4 relative overflow-hidden">
      <div className="absolute top-1/4 -left-20 w-72 h-72 bg-indigo-600/20 rounded-full blur-3xl animate-pulse-glow" />
      <div className="absolute bottom-1/4 -right-20 w-72 h-72 bg-cyan-400/15 rounded-full blur-3xl animate-pulse-glow" style={{ animationDelay: '1.5s' }} />

      <div className="w-full max-w-md relative z-10 animate-slide-up">
        <div className="flex justify-center mb-8">
          <Logo size="lg" showTagline={true} />
        </div>

        <div className="glass-card p-8">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900">Welcome Back</h2>
            <p className="text-gray-500 mt-1">Sign in to your dashboard</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label className="text-gray-700">Email</Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-11 rounded-xl border-gray-200 bg-white/60 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="you@example.com"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-gray-700">Password</Label>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-11 rounded-xl border-gray-200 bg-white/60 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 pr-10"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {/* ✅ FORGOT PASSWORD LINK ADDED HERE */}
              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-sm text-indigo-600 hover:text-indigo-700 hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-11 rounded-xl btn-gradient text-base"
              disabled={loading}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  Signing in...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <LogIn className="h-4 w-4" />
                  Sign In
                </span>
              )}
            </Button>
          </form>

          <p className="text-sm text-center text-gray-500 mt-6">
            Don't have an account?{' '}
            <Link href="/register" className="text-indigo-600 hover:text-indigo-700 font-medium hover:underline">
              Request Access
            </Link>
          </p>

          <div className="flex items-center justify-center gap-3 mt-4 text-xs text-gray-400">
            <Link href="/terms" className="hover:text-indigo-500 hover:underline transition-colors">
              Terms of Service
            </Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-indigo-500 hover:underline transition-colors">
              Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center auth-bg">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-cyan-400 border-t-transparent" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  )
}

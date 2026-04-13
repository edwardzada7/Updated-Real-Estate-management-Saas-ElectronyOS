'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { LogIn, AlertCircle } from 'lucide-react'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()

  // Check for error params from middleware redirects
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

  // Fetch profile — returns profile or null, no auto-creation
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
          // Sign out — don't leave a dangling session for a user without a profile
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
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold text-center">
            Welcome Back
          </CardTitle>
          <CardDescription className="text-center">
            Enter your credentials to access your dashboard
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleLogin}>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Password</Label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </CardContent>

          <CardFooter className="flex flex-col space-y-4">
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Signing in...' : (
                <>
                  <LogIn className="h-4 w-4 mr-2" />
                  Sign In
                </>
              )}
            </Button>

            <p className="text-sm text-center text-muted-foreground">
              Don't have an account?{' '}
              <Link href="/register" className="text-primary hover:underline">
                Register here
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}

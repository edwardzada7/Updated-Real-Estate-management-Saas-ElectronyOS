'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Building2, AlertCircle, CheckCircle } from 'lucide-react'

export default function EstateRegistrationPage() {
  const [estateName, setEstateName] = useState('')
  const [address, setAddress] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const router = useRouter()
  const supabase = createClient()

  const handleRegister = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      setLoading(false)
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      setLoading(false)
      return
    }

    if (!estateName.trim() || !address.trim() || !fullName.trim() || !phone.trim()) {
      setError('All fields are required')
      setLoading(false)
      return
    }

    try {
      // Step 1: Check if estate name already exists
      const { data: existingEstate, error: checkError } = await supabase
        .from('estates')
        .select('id')
        .eq('name', estateName.trim())
        .maybeSingle()

      if (checkError) {
        console.error('Estate check error:', checkError)
        setError('Failed to verify estate name. Please try again.')
        setLoading(false)
        return
      }

      if (existingEstate) {
        setError('An estate with this name already exists. Please choose a different name.')
        setLoading(false)
        return
      }

      // Step 2: Create auth user
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: 'admin',
          },
        },
      })

      if (signUpError) {
        setError(signUpError.message)
        setLoading(false)
        return
      }

      if (!authData?.user) {
        setError('User creation failed. Please try again.')
        setLoading(false)
        return
      }

      const userId = authData.user.id

      // Step 3: Create estate record
      const { data: estateData, error: estateError } = await supabase
        .from('estates')
        .insert({
          name: estateName.trim(),
          address: address.trim(),
          phone: phone.trim(),
          admin_id: userId,
        })
        .select()
        .single()

      if (estateError || !estateData) {
        console.error('Estate creation error:', estateError)
        // Auth user was created but estate failed — show clear error
        setError(`Failed to create estate: ${estateError?.message || 'Unknown error'}. Your account was created but estate setup failed. Please contact support.`)
        setLoading(false)
        return
      }

      // Step 4: Create admin profile (upsert to prevent duplicates)
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: userId,
            email: email,
            full_name: fullName.trim(),
            phone: phone.trim(),
            role: 'admin',
            estate_id: estateData.id,
            created_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        )

      if (profileError) {
        console.error('Profile creation error:', profileError)
        setError(`Failed to create admin profile: ${profileError.message}. Please contact support.`)
        setLoading(false)
        return
      }

      // Step 5: All records created — redirect
      setSuccess('Estate created successfully! Redirecting to dashboard...')

      setTimeout(() => {
        router.push('/admin/dashboard')
      }, 1500)

    } catch (err) {
      console.error('Registration error:', err)
      setError('An unexpected error occurred. Please try again.')
    }

    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="space-y-1">
          <div className="flex items-center gap-2 justify-center mb-2">
            <Building2 className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold text-center">Estate Registration</CardTitle>
          <CardDescription className="text-center">
            Register your estate and become its administrator
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleRegister}>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {success && (
              <Alert>
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>{success}</AlertDescription>
              </Alert>
            )}

            <div className="border-b pb-4">
              <h3 className="font-medium mb-3">Estate Information</h3>

              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="estateName">Estate Name</Label>
                  <Input
                    id="estateName"
                    value={estateName}
                    onChange={(e) => setEstateName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            <div>
              <h3 className="font-medium mb-3">Admin Account</h3>

              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col space-y-4">
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Creating Estate...' : 'Register Estate'}
            </Button>

            <p className="text-sm text-center text-muted-foreground">
              <Link href="/register" className="text-primary hover:underline">
                Back to registration options
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}

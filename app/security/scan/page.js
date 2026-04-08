'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ShieldCheck, LogOut, Scan, Clock, CheckCircle, XCircle, AlertTriangle, User } from 'lucide-react'

export default function SecurityScan() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  
  // Verification state
  const [codeInput, setCodeInput] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [verificationResult, setVerificationResult] = useState(null)
  const [recentVerifications, setRecentVerifications] = useState([])
  
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        setUser(user)
        // Fetch profile with role and estate_id
        const { data: profileData } = await supabase
          .from('profiles')
          .select('id, email, full_name, role, estate_id, created_at')
          .eq('id', user.id)
          .single()
        setProfile(profileData)
      }
      setLoading(false)
    }

    getUser()
  }, [supabase])

  // Verify visitor code
  const handleVerifyCode = async (e) => {
    e.preventDefault()
    
    if (!codeInput.trim() || !profile?.estate_id) return
    
    setVerifying(true)
    setVerificationResult(null)
    
    try {
      // Fetch visitor code matching code and estate_id
      const { data: visitorCode, error } = await supabase
        .from('visitor_codes')
        .select('id, visitor_name, code, expires_at, used, user_id')
        .eq('code', codeInput.trim())
        .eq('estate_id', profile.estate_id)
        .single()

      const now = new Date()
      let result = null

      if (error || !visitorCode) {
        // Code not found
        result = {
          status: 'denied',
          reason: 'Invalid Code',
          message: 'This code does not exist or is not valid for this estate.',
          code: codeInput.trim(),
          timestamp: now,
        }
      } else if (new Date(visitorCode.expires_at) < now) {
        // Code expired - notify resident
        await supabase.from('notifications').insert({
          user_id: visitorCode.user_id,
          title: 'Expired Code Attempt',
          message: `A visitor attempted to use an expired code for "${visitorCode.visitor_name}"`,
          type: 'visitor',
          link: '/resident/dashboard',
          metadata: { 
            visitor_name: visitorCode.visitor_name, 
            code: visitorCode.code,
            attempted_at: now.toISOString()
          },
          read: false,
          created_at: now.toISOString()
        })

        result = {
          status: 'denied',
          reason: 'Code Expired',
          message: `This code expired on ${new Date(visitorCode.expires_at).toLocaleString()}`,
          visitorName: visitorCode.visitor_name,
          expiresAt: visitorCode.expires_at,
          code: codeInput.trim(),
          timestamp: now,
        }
      } else if (visitorCode.used) {
        // Code already used
        result = {
          status: 'denied',
          reason: 'Already Used',
          message: 'This code has already been used for entry.',
          visitorName: visitorCode.visitor_name,
          expiresAt: visitorCode.expires_at,
          code: codeInput.trim(),
          timestamp: now,
        }
      } else {
        // Access granted - mark code as used
        const { error: updateError } = await supabase
          .from('visitor_codes')
          .update({ used: true })
          .eq('id', visitorCode.id)

        if (updateError) {
          console.error('Error updating code:', updateError)
        }

        // Notify resident that visitor has arrived
        await supabase.from('notifications').insert({
          user_id: visitorCode.user_id,
          title: 'Visitor Arrived',
          message: `Your visitor ${visitorCode.visitor_name} has entered the estate`,
          type: 'visitor',
          link: '/resident/dashboard',
          metadata: { 
            visitor_name: visitorCode.visitor_name, 
            code: visitorCode.code,
            arrived_at: now.toISOString()
          },
          read: false,
          created_at: now.toISOString()
        })

        result = {
          status: 'granted',
          reason: 'Access Granted',
          message: 'Visitor verified successfully. Allow entry.',
          visitorName: visitorCode.visitor_name,
          expiresAt: visitorCode.expires_at,
          code: codeInput.trim(),
          timestamp: now,
        }
      }

      setVerificationResult(result)
      setRecentVerifications(prev => [result, ...prev].slice(0, 10))
      setCodeInput('')
      
    } catch (err) {
      console.error('Verification error:', err)
      setVerificationResult({
        status: 'denied',
        reason: 'Error',
        message: 'An error occurred during verification. Please try again.',
        code: codeInput.trim(),
        timestamp: new Date(),
      })
    }
    
    setVerifying(false)
  }

  // Clear result after viewing
  const clearResult = () => {
    setVerificationResult(null)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="bg-background border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-bold">Security Gate</h1>
          </div>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="h-4 w-4 mr-2" />
            Logout
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Estate Assignment Warning */}
        {profile && !profile.estate_id && (
          <Alert className="mb-6 border-yellow-500 bg-yellow-50">
            <AlertTriangle className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              You are not assigned to an estate yet. Please contact your administrator.
            </AlertDescription>
          </Alert>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Verification Panel */}
          <div className="space-y-6">
            {/* Code Input Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Scan className="h-5 w-5" />
                  Verify Visitor Code
                </CardTitle>
                <CardDescription>Enter the 5-digit visitor code</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleVerifyCode} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="codeInput">Visitor Code</Label>
                    <Input
                      id="codeInput"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={5}
                      placeholder="Enter 5-digit code"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, ''))}
                      className="text-2xl text-center font-mono tracking-widest h-14"
                      disabled={!profile?.estate_id}
                      autoComplete="off"
                    />
                  </div>
                  <Button 
                    type="submit" 
                    className="w-full h-12 text-lg"
                    disabled={verifying || codeInput.length !== 5 || !profile?.estate_id}
                  >
                    {verifying ? (
                      <span className="flex items-center gap-2">
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                        Verifying...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Scan className="h-5 w-5" />
                        Verify Code
                      </span>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Verification Result */}
            {verificationResult && (
              <Card className={`border-2 ${
                verificationResult.status === 'granted' 
                  ? 'border-green-500 bg-green-50' 
                  : 'border-red-500 bg-red-50'
              }`}>
                <CardContent className="pt-6">
                  <div className="text-center">
                    {verificationResult.status === 'granted' ? (
                      <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
                    ) : (
                      <XCircle className="h-16 w-16 text-red-600 mx-auto mb-4" />
                    )}
                    
                    <h2 className={`text-2xl font-bold mb-2 ${
                      verificationResult.status === 'granted' ? 'text-green-800' : 'text-red-800'
                    }`}>
                      {verificationResult.reason}
                    </h2>
                    
                    <p className={`mb-4 ${
                      verificationResult.status === 'granted' ? 'text-green-700' : 'text-red-700'
                    }`}>
                      {verificationResult.message}
                    </p>

                    {/* Visitor Details */}
                    <div className={`rounded-lg p-4 ${
                      verificationResult.status === 'granted' ? 'bg-green-100' : 'bg-red-100'
                    }`}>
                      {verificationResult.visitorName && (
                        <div className="flex justify-between items-center mb-2">
                          <span className={verificationResult.status === 'granted' ? 'text-green-700' : 'text-red-700'}>
                            <User className="h-4 w-4 inline mr-1" />
                            Visitor:
                          </span>
                          <span className={`font-semibold ${
                            verificationResult.status === 'granted' ? 'text-green-800' : 'text-red-800'
                          }`}>
                            {verificationResult.visitorName}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between items-center mb-2">
                        <span className={verificationResult.status === 'granted' ? 'text-green-700' : 'text-red-700'}>
                          Code:
                        </span>
                        <span className={`font-mono font-semibold ${
                          verificationResult.status === 'granted' ? 'text-green-800' : 'text-red-800'
                        }`}>
                          {verificationResult.code}
                        </span>
                      </div>
                      {verificationResult.expiresAt && (
                        <div className="flex justify-between items-center">
                          <span className={verificationResult.status === 'granted' ? 'text-green-700' : 'text-red-700'}>
                            <Clock className="h-4 w-4 inline mr-1" />
                            Expires:
                          </span>
                          <span className={`font-semibold ${
                            verificationResult.status === 'granted' ? 'text-green-800' : 'text-red-800'
                          }`}>
                            {new Date(verificationResult.expiresAt).toLocaleString()}
                          </span>
                        </div>
                      )}
                    </div>

                    <Button 
                      variant="outline" 
                      onClick={clearResult} 
                      className="mt-4"
                    >
                      Clear & Scan Next
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Recent Verifications */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Recent Verifications
              </CardTitle>
              <CardDescription>Latest access checks</CardDescription>
            </CardHeader>
            <CardContent>
              {recentVerifications.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Scan className="h-12 w-12 mx-auto mb-2 opacity-20" />
                  <p>No verifications yet</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto">
                  {recentVerifications.map((verification, index) => (
                    <div 
                      key={index} 
                      className={`flex items-center justify-between p-3 rounded-lg border ${
                        verification.status === 'granted' 
                          ? 'bg-green-50 border-green-200' 
                          : 'bg-red-50 border-red-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {verification.status === 'granted' ? (
                          <CheckCircle className="h-5 w-5 text-green-600" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-600" />
                        )}
                        <div>
                          <p className={`font-medium ${
                            verification.status === 'granted' ? 'text-green-800' : 'text-red-800'
                          }`}>
                            {verification.visitorName || 'Unknown'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Code: {verification.code}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                          verification.status === 'granted' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {verification.reason}
                        </span>
                        <p className="text-xs text-muted-foreground mt-1">
                          {verification.timestamp.toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}

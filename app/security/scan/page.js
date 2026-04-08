'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ShieldCheck, LogOut, Scan, Clock, CheckCircle, XCircle, AlertTriangle, User, Camera, Keyboard, Home, Building2 } from 'lucide-react'
import dynamic from 'next/dynamic'

// Dynamically import QR scanner to avoid SSR issues
const Scanner = dynamic(() => import('@yudiel/react-qr-scanner').then(mod => mod.Scanner), {
  ssr: false,
  loading: () => (
    <div className="w-full h-64 bg-muted animate-pulse rounded-lg flex items-center justify-center">
      <Camera className="h-8 w-8 text-muted-foreground" />
    </div>
  )
})

export default function SecurityScan() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [estate, setEstate] = useState(null)
  const [loading, setLoading] = useState(true)
  
  // Scan mode: 'camera' or 'manual'
  const [scanMode, setScanMode] = useState('camera')
  const [cameraActive, setCameraActive] = useState(true)
  
  // Manual input state
  const [codeInput, setCodeInput] = useState('')
  const [verifying, setVerifying] = useState(false)
  
  // Verification result
  const [verificationResult, setVerificationResult] = useState(null)
  const [recentVerifications, setRecentVerifications] = useState([])
  
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        setUser(user)
        const { data: profileData } = await supabase
          .from('profiles')
          .select('id, email, full_name, role, estate_id, created_at')
          .eq('id', user.id)
          .single()
        setProfile(profileData)

        if (profileData?.estate_id) {
          const { data: estateData } = await supabase
            .from('estates')
            .select('*')
            .eq('id', profileData.estate_id)
            .single()
          setEstate(estateData)
        }
      }
      setLoading(false)
    }

    getUser()
  }, [supabase])

  // Handle QR code scan
  const handleQRScan = async (result) => {
    if (!result || !result[0]?.rawValue || verifying) return
    
    const scannedValue = result[0].rawValue
    console.log('QR Scanned:', scannedValue)
    
    // Pause camera during verification
    setCameraActive(false)
    await verifyResident(scannedValue)
  }

  // Handle manual code input
  const handleManualVerify = async (e) => {
    e.preventDefault()
    if (!codeInput.trim()) return
    await verifyResident(codeInput.trim())
    setCodeInput('')
  }

  // Verify resident by QR token or visitor code
  const verifyResident = async (code) => {
    setVerifying(true)
    setVerificationResult(null)

    const now = new Date()
    
    console.log('🔍 Verifying code:', code)
    console.log('📏 Code length:', code.length)

    try {
      // Check if it's a visitor code (5 digits) or QR token (32+ chars)
      const isVisitorCode = /^\d{5}$/.test(code)
      const isResidentQR = code.length >= 32
      
      console.log('🎯 Detection:', { isVisitorCode, isResidentQR })

      if (isResidentQR) {
        console.log('🔐 Processing as QR token...')
        // Verify resident QR token - ONLY use qr_token field
        const { data: residentProfile, error } = await supabase
          .from('profiles')
          .select('id, full_name, email, role, estate_id, house_number, qr_token')
          .eq('qr_token', code)
          .single()

        console.log('📊 Query result:', { found: !!residentProfile, error: error?.message })

        if (error || !residentProfile) {
          console.log('❌ QR token not found in database')
          setVerificationResult({
            type: 'resident',
            status: 'denied',
            reason: 'Invalid QR Code',
            message: 'QR code not found. Please ensure the resident has generated their QR code.',
            code: code.substring(0, 10) + '...',
            timestamp: now,
          })
        } else if (residentProfile.estate_id !== profile?.estate_id) {
          console.log('❌ Wrong estate:', { resident_estate: residentProfile.estate_id, security_estate: profile?.estate_id })
          setVerificationResult({
            type: 'resident',
            status: 'denied',
            reason: 'Wrong Estate',
            message: `This resident belongs to a different estate. Access denied.`,
            code: code.substring(0, 10) + '...',
            timestamp: now,
          })
        } else {
          console.log('✅ Resident verified, checking payment status...')
          // Check resident's payment status
          const { data: charges } = await supabase
            .from('charges')
            .select('id, amount, grace_end_date')
            .eq('user_id', residentProfile.id)
            .eq('status', 'pending')

          const totalDue = charges?.reduce((sum, c) => sum + (parseFloat(c.amount) || 0), 0) || 0
          const hasOverdue = charges?.some(c => c.grace_end_date && new Date(c.grace_end_date) < now) || false

          let residentStatus = 'active'
          if (totalDue > 0) {
            residentStatus = hasOverdue ? 'restricted' : 'grace'
          }

          console.log('💰 Payment status:', { totalDue, hasOverdue, residentStatus })

          // Get estate name
          const { data: residentEstate } = await supabase
            .from('estates')
            .select('name')
            .eq('id', residentProfile.estate_id)
            .single()

          setVerificationResult({
            type: 'resident',
            status: residentStatus === 'restricted' ? 'flagged' : 'granted',
            reason: residentStatus === 'restricted' ? 'Access Flagged' : 'Resident Verified',
            message: residentStatus === 'restricted' 
              ? 'This resident has overdue payments. Verify manually before allowing entry.'
              : 'Resident verified successfully. Allow entry.',
            residentName: residentProfile.full_name,
            houseNumber: residentProfile.house_number || 'Not assigned',
            estateName: residentEstate?.name || 'Unknown',
            residentStatus: residentStatus,
            code: code.substring(0, 10) + '...',
            timestamp: now,
          })
        }
      } else if (isVisitorCode) {
        // Verify visitor code (existing logic)
        const { data: visitorCode, error } = await supabase
          .from('visitor_codes')
          .select('id, visitor_name, code, expires_at, used, user_id')
          .eq('code', code)
          .eq('estate_id', profile?.estate_id)
          .single()

        if (error || !visitorCode) {
          setVerificationResult({
            type: 'visitor',
            status: 'denied',
            reason: 'Invalid Code',
            message: 'This visitor code does not exist or is not valid for this estate.',
            code: code,
            timestamp: now,
          })
        } else if (new Date(visitorCode.expires_at) < now) {
          // Notify resident about expired attempt
          await supabase.from('notifications').insert({
            user_id: visitorCode.user_id,
            title: 'Expired Code Attempt',
            message: `A visitor attempted to use an expired code for "${visitorCode.visitor_name}"`,
            type: 'visitor',
            link: '/resident/dashboard',
            metadata: { visitor_name: visitorCode.visitor_name, code: visitorCode.code },
            read: false,
            created_at: now.toISOString()
          })

          setVerificationResult({
            type: 'visitor',
            status: 'denied',
            reason: 'Code Expired',
            message: `This code expired on ${new Date(visitorCode.expires_at).toLocaleString()}`,
            visitorName: visitorCode.visitor_name,
            code: code,
            timestamp: now,
          })
        } else if (visitorCode.used) {
          setVerificationResult({
            type: 'visitor',
            status: 'denied',
            reason: 'Already Used',
            message: 'This code has already been used for entry.',
            visitorName: visitorCode.visitor_name,
            code: code,
            timestamp: now,
          })
        } else {
          // Mark code as used
          await supabase
            .from('visitor_codes')
            .update({ used: true })
            .eq('id', visitorCode.id)

          // Notify resident
          await supabase.from('notifications').insert({
            user_id: visitorCode.user_id,
            title: 'Visitor Arrived',
            message: `Your visitor ${visitorCode.visitor_name} has entered the estate`,
            type: 'visitor',
            link: '/resident/dashboard',
            metadata: { visitor_name: visitorCode.visitor_name, code: visitorCode.code },
            read: false,
            created_at: now.toISOString()
          })

          setVerificationResult({
            type: 'visitor',
            status: 'granted',
            reason: 'Access Granted',
            message: 'Visitor verified successfully. Allow entry.',
            visitorName: visitorCode.visitor_name,
            code: code,
            timestamp: now,
          })
        }
      } else {
        console.log('❌ Invalid code format')
        setVerificationResult({
          type: 'unknown',
          status: 'denied',
          reason: 'Invalid Format',
          message: 'Unrecognized code format. Please scan a valid resident QR code (32+ chars) or enter a 5-digit visitor code.',
          code: code.substring(0, 20) + (code.length > 20 ? '...' : ''),
          timestamp: now,
        })
      }

      // Add to recent verifications
      if (verificationResult) {
        setRecentVerifications(prev => [verificationResult, ...prev].slice(0, 10))
      }

    } catch (err) {
      console.error('❌ Verification error:', err)
      setVerificationResult({
        type: 'error',
        status: 'denied',
        reason: 'Error',
        message: 'An error occurred during verification. Please try again.',
        code: code.substring(0, 20) + (code.length > 20 ? '...' : ''),
        timestamp: now,
      })
    }

    setVerifying(false)
  }

  // Add result to recent after state updates
  useEffect(() => {
    if (verificationResult) {
      setRecentVerifications(prev => {
        const exists = prev.some(v => v.code === verificationResult.code && v.timestamp === verificationResult.timestamp)
        if (exists) return prev
        return [verificationResult, ...prev].slice(0, 10)
      })
    }
  }, [verificationResult])

  // Clear result and resume camera
  const clearResult = () => {
    setVerificationResult(null)
    setCameraActive(true)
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
            {estate && <span className="text-sm text-muted-foreground">• {estate.name}</span>}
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
          {/* Scanner Panel */}
          <div className="space-y-4">
            {/* Mode Toggle */}
            <div className="flex gap-2">
              <Button
                variant={scanMode === 'camera' ? 'default' : 'outline'}
                onClick={() => { setScanMode('camera'); setCameraActive(true) }}
                className="flex-1"
              >
                <Camera className="h-4 w-4 mr-2" />
                Camera Scan
              </Button>
              <Button
                variant={scanMode === 'manual' ? 'default' : 'outline'}
                onClick={() => setScanMode('manual')}
                className="flex-1"
              >
                <Keyboard className="h-4 w-4 mr-2" />
                Manual Entry
              </Button>
            </div>

            {/* Scanner Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Scan className="h-5 w-5" />
                  {scanMode === 'camera' ? 'Scan QR Code' : 'Enter Code'}
                </CardTitle>
                <CardDescription>
                  {scanMode === 'camera' 
                    ? 'Point camera at resident QR code or switch to manual for visitor codes'
                    : 'Enter 5-digit visitor code or paste resident QR token'
                  }
                </CardDescription>
              </CardHeader>
              <CardContent>
                {scanMode === 'camera' ? (
                  <div className="space-y-4">
                    {cameraActive && !verificationResult && (
                      <div className="relative overflow-hidden rounded-lg border">
                        <Scanner
                          onScan={handleQRScan}
                          onError={(error) => console.log('Scanner error:', error)}
                          constraints={{ facingMode: 'environment' }}
                          styles={{
                            container: { width: '100%', paddingTop: '75%' },
                            video: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }
                          }}
                        />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="w-48 h-48 border-2 border-primary rounded-lg"></div>
                        </div>
                      </div>
                    )}
                    {verifying && (
                      <div className="text-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                        <p className="mt-2 text-muted-foreground">Verifying...</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleManualVerify} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="codeInput">Code</Label>
                      <Input
                        id="codeInput"
                        placeholder="Enter code..."
                        value={codeInput}
                        onChange={(e) => setCodeInput(e.target.value)}
                        className="text-lg"
                        autoComplete="off"
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={verifying || !codeInput.trim()}>
                      {verifying ? 'Verifying...' : 'Verify'}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>

            {/* Verification Result */}
            {verificationResult && (
              <Card className={`border-2 ${
                verificationResult.status === 'granted' 
                  ? 'border-green-500 bg-green-50' 
                  : verificationResult.status === 'flagged'
                    ? 'border-yellow-500 bg-yellow-50'
                    : 'border-red-500 bg-red-50'
              }`}>
                <CardContent className="pt-6">
                  <div className="text-center">
                    {verificationResult.status === 'granted' && (
                      <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
                    )}
                    {verificationResult.status === 'flagged' && (
                      <AlertTriangle className="h-16 w-16 text-yellow-600 mx-auto mb-4" />
                    )}
                    {verificationResult.status === 'denied' && (
                      <XCircle className="h-16 w-16 text-red-600 mx-auto mb-4" />
                    )}
                    
                    <h2 className={`text-2xl font-bold mb-2 ${
                      verificationResult.status === 'granted' 
                        ? 'text-green-800' 
                        : verificationResult.status === 'flagged'
                          ? 'text-yellow-800'
                          : 'text-red-800'
                    }`}>
                      {verificationResult.reason}
                    </h2>
                    
                    <p className={`mb-4 ${
                      verificationResult.status === 'granted' 
                        ? 'text-green-700' 
                        : verificationResult.status === 'flagged'
                          ? 'text-yellow-700'
                          : 'text-red-700'
                    }`}>
                      {verificationResult.message}
                    </p>

                    {/* Resident Details */}
                    {verificationResult.type === 'resident' && verificationResult.residentName && (
                      <div className={`rounded-lg p-4 text-left ${
                        verificationResult.status === 'granted' 
                          ? 'bg-green-100' 
                          : verificationResult.status === 'flagged'
                            ? 'bg-yellow-100'
                            : 'bg-red-100'
                      }`}>
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4" />
                            <span className="font-medium">Name:</span>
                            <span>{verificationResult.residentName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Home className="h-4 w-4" />
                            <span className="font-medium">House:</span>
                            <span>{verificationResult.houseNumber}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Building2 className="h-4 w-4" />
                            <span className="font-medium">Estate:</span>
                            <span>{verificationResult.estateName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">Status:</span>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              verificationResult.residentStatus === 'active'
                                ? 'bg-green-200 text-green-800'
                                : verificationResult.residentStatus === 'grace'
                                  ? 'bg-yellow-200 text-yellow-800'
                                  : 'bg-red-200 text-red-800'
                            }`}>
                              {verificationResult.residentStatus === 'active' ? 'Active' 
                                : verificationResult.residentStatus === 'grace' ? 'Grace Period' 
                                : 'Restricted'}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Visitor Details */}
                    {verificationResult.type === 'visitor' && verificationResult.visitorName && (
                      <div className={`rounded-lg p-4 ${
                        verificationResult.status === 'granted' ? 'bg-green-100' : 'bg-red-100'
                      }`}>
                        <p className="font-medium">Visitor: {verificationResult.visitorName}</p>
                      </div>
                    )}

                    <Button 
                      variant="outline" 
                      onClick={clearResult} 
                      className="mt-4"
                    >
                      Scan Next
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
                  {recentVerifications.map((v, index) => (
                    <div 
                      key={index} 
                      className={`flex items-center justify-between p-3 rounded-lg border ${
                        v.status === 'granted' 
                          ? 'bg-green-50 border-green-200' 
                          : v.status === 'flagged'
                            ? 'bg-yellow-50 border-yellow-200'
                            : 'bg-red-50 border-red-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {v.status === 'granted' ? (
                          <CheckCircle className="h-5 w-5 text-green-600" />
                        ) : v.status === 'flagged' ? (
                          <AlertTriangle className="h-5 w-5 text-yellow-600" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-600" />
                        )}
                        <div>
                          <p className="font-medium">
                            {v.residentName || v.visitorName || 'Unknown'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {v.type === 'resident' ? 'Resident' : 'Visitor'}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                          v.status === 'granted' 
                            ? 'bg-green-100 text-green-800' 
                            : v.status === 'flagged'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                        }`}>
                          {v.reason}
                        </span>
                        <p className="text-xs text-muted-foreground mt-1">
                          {v.timestamp.toLocaleTimeString()}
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

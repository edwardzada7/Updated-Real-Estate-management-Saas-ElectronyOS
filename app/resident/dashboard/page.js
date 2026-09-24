'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Home, LogOut, User, AlertTriangle, DollarSign, CreditCard, Ban, UserPlus, Copy, CheckCircle, Zap, FileText, Building2, Wallet, ShieldCheck } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog'
import NotificationBell from '@/components/NotificationBell'
import ResidentQRCode from '@/components/ResidentQRCode'

export default function ResidentDashboard() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [estate, setEstate] = useState(null)
  const [charges, setCharges] = useState([])
  const [totalDue, setTotalDue] = useState(0)
  const [overdueAmount, setOverdueAmount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [paymentLoading, setPaymentLoading] = useState(false)
  
  // Visitor code state
  const [visitorName, setVisitorName] = useState('')
  const [duration, setDuration] = useState('2')
  const [generatedCode, setGeneratedCode] = useState(null)
  const [codeExpiry, setCodeExpiry] = useState(null)
  const [codeVisitorName, setCodeVisitorName] = useState('')
  const [codeDuration, setCodeDuration] = useState('')
  const [generatingCode, setGeneratingCode] = useState(false)
  const [codeCopied, setCodeCopied] = useState(false)
  
  // Terms acceptance state (versioned via /api/resident/terms/*)
  const [showTermsModal, setShowTermsModal] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const [termsData, setTermsData] = useState(null) // { latest_version, terms: {title, content, version} }
  
  // Electricity purchase state
  const [electricityAmount, setElectricityAmount] = useState('')
  const [estimatedUnits, setEstimatedUnits] = useState(0)
  const [electricityTokens, setElectricityTokens] = useState([])
  const [buyingElectricity, setBuyingElectricity] = useState(false)
  const [showTokenModal, setShowTokenModal] = useState(false)
  const [latestToken, setLatestToken] = useState(null)

  // Feature flags loaded from /api/features/me. Historical data (charges,
  // tokens, codes) remains visible regardless of these flags; only the
  // ACTION cards are hidden when their feature is disabled.
  const [features, setFeatures] = useState({
    visitor_codes_enabled: true,
    service_charge_enabled: true,
    electricity_enabled: true,
  })
  
  const router = useRouter()
  const supabase = createClient()

  // Format currency in Nigerian Naira
  const formatNaira = (amount) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount).replace('NGN', '₦')
  }

  // Determine user status based on charges and grace period
  const getUserStatus = () => {
    if (charges.length === 0 || totalDue === 0) {
      return { status: 'active', message: null }
    }

    const now = new Date()
    const hasOverdueCharge = charges.some(charge => {
      if (charge.grace_end_date) {
        return new Date(charge.grace_end_date) < now
      }
      return false
    })

    if (hasOverdueCharge) {
      return { 
        status: 'restricted', 
        message: 'Payment overdue. Access restricted.' 
      }
    }

    // Has pending charges but within grace period
    return { 
      status: 'grace', 
      message: 'You have outstanding payments. Grace period active.' 
    }
  }

  const { status: userStatus, message: statusMessage } = getUserStatus()

  useEffect(() => {
    const fetchData = async () => {
      console.log('=== Starting fetchData ===')
      try {
        // 1. Get authenticated user
        const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()
        
        if (authError) {
          console.log('Auth error:', authError)
          setLoading(false)
          return
        }
        
        if (!authUser) {
          console.log('No authenticated user found')
          setLoading(false)
          return
        }
        
        console.log('Authenticated user ID:', authUser.id)
        setUser(authUser)
        
        // 2. Fetch user profile from "profiles" table
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .single()
        
        console.log('Profile response:', { data: profileData, error: profileError })
        
        if (profileError) {
          console.log('Error fetching profile:', profileError)
          setLoading(false)
          return
        }
        
        setProfile(profileData)
        console.log('Profile estate_id:', profileData?.estate_id)

        // 3. Fetch estate using profile.estate_id
        if (profileData?.estate_id) {
          console.log('Fetching estate with ID:', profileData.estate_id)
          
          const { data: estateData, error: estateError } = await supabase
            .from('estates')
            .select('*')
            .eq('id', profileData.estate_id)
            .single()
          
          console.log('Estate response:', { data: estateData, error: estateError })
          
          if (estateError) {
            console.log('Error fetching estate:', estateError)
          } else if (estateData) {
            setEstate(estateData)
            console.log('Estate data loaded:')
            console.log('  - Name:', estateData.name)
            console.log('  - Rules:', estateData.rules ? estateData.rules.substring(0, 50) + '...' : 'Not set')
            console.log('  - Electricity Tariff:', estateData.electricity_tariff)
            console.log('  - Service Charge:', estateData.service_charge)
          }
        } else {
          console.log('User has no estate_id assigned')
        }

        // 4. Fetch pending charges with grace_end_date
        if (profileData) {
          let chargesQuery = supabase
            .from('charges')
            .select('id, title, amount, status, created_at, due_date, grace_end_date, billing_period')
            .eq('user_id', profileData.id)
            .eq('status', 'pending')

          if (profileData.estate_id) {
            chargesQuery = chargesQuery.eq('estate_id', profileData.estate_id)
          }

          const { data: chargesData, error: chargesError } = await chargesQuery.order('created_at', { ascending: false })

          if (chargesError) {
            console.log('Error fetching charges:', chargesError)
          } else if (chargesData) {
            setCharges(chargesData)
            
            // Calculate total_due = sum of all pending charges
            const total = chargesData.reduce((sum, charge) => sum + (parseFloat(charge.amount) || 0), 0)
            setTotalDue(total)
            
            // Calculate overdue_amount = sum of charges past grace_end_date
            const now = new Date()
            const overdue = chargesData.reduce((sum, charge) => {
              if (charge.grace_end_date && new Date(charge.grace_end_date) < now) {
                return sum + (parseFloat(charge.amount) || 0)
              }
              return sum
            }, 0)
            setOverdueAmount(overdue)
            
            console.log('Charges loaded:', chargesData.length)
            console.log('Total due:', total)
            console.log('Overdue amount:', overdue)
          }
          
          // 6. Fetch electricity tokens
          const { data: tokensData, error: tokensError } = await supabase
            .from('electricity_tokens')
            .select('*')
            .eq('user_id', authUser.id)
            .order('created_at', { ascending: false })
            .limit(10)
          
          if (tokensError) {
            console.log('Error fetching electricity tokens (table may not exist):', tokensError.message)
          } else {
            setElectricityTokens(tokensData || [])
            console.log('Electricity tokens loaded:', tokensData?.length || 0)
          }
        }
        
        console.log('=== fetchData complete ===')
      } catch (err) {
        console.log('Unexpected error in fetchData:', err)
      }
      setLoading(false)
    }

    fetchData()
  }, [supabase])

  // Load feature flags (separate from estate fetch).
  // Also re-loads on window focus and on the global 'subscription:updated'
  // event so the electricity card / service charge card unlock instantly
  // when the admin upgrades the plan, without a manual refresh.
  useEffect(() => {
    const loadFeatures = async () => {
      try {
        const res = await fetch('/api/features/me', { cache: 'no-store' })
        if (res.ok) {
          const body = await res.json()
          if (body?.features) {
            setFeatures((prev) => ({ ...prev, ...body.features }))
          }
        }
      } catch (e) {
        console.warn('[resident] loadFeatures error:', e.message)
      }
    }
    loadFeatures()
    const onFocus = () => loadFeatures()
    const onSub = () => loadFeatures()
    window.addEventListener('focus', onFocus)
    window.addEventListener('subscription:updated', onSub)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('subscription:updated', onSub)
    }
  }, [])

  // Check if terms modal should be shown after profile and estate are loaded
  // NEW: uses versioned terms API for accurate per-version acceptance tracking
  useEffect(() => {
    if (!profile) return
    if (profile.role === 'admin' || profile.role === 'superadmin' || profile.role === 'security') return

    let cancelled = false
    fetch('/api/resident/terms/status', { cache: 'no-store' })
      .then(r => r.json())
      .then(b => {
        if (cancelled) return
        if (b && b.has_accepted === false && b.terms) {
          setTermsData(b)
          setShowTermsModal(true)
        }
      })
      .catch(err => console.error('[Terms] status check failed:', err))
    return () => { cancelled = true }
  }, [profile])

  // Handle accepting terms via versioned API
  const handleAcceptTerms = async () => {
    if (!termsData?.terms?.version) return
    setAccepting(true)
    try {
      const r = await fetch('/api/resident/terms/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: termsData.terms.version,
          terms_id: termsData.terms.id || null,
        }),
      })
      const b = await r.json()
      if (!r.ok) {
        console.error('[Terms] Accept error:', b.error)
        alert(b.error || 'Failed to accept terms. Please try again.')
      } else {
        setProfile(prev => ({
          ...prev,
          terms_accepted: true,
          terms_accepted_at: b.accepted_at,
          terms_accepted_version: b.accepted_version,
          last_terms_seen: b.accepted_at,
        }))
        setShowTermsModal(false)
        setTermsData(null)
      }
    } catch (err) {
      console.error('[Terms] Unexpected error:', err)
      alert('An error occurred. Please try again.')
    }
    setAccepting(false)
  }

  // Generate random 5-digit code
  const generateCode = () => {
    return Math.floor(10000 + Math.random() * 90000).toString()
  }

  // Handle visitor code submission
  const handleGenerateVisitorCode = async (e) => {
    e.preventDefault()
    
    if (!visitorName.trim() || !profile?.estate_id) return
    
    setGeneratingCode(true)
    
    try {
      const code = generateCode()
      const now = new Date()
      const hoursToAdd = parseInt(duration)
      const expiresAt = new Date(now.getTime() + hoursToAdd * 60 * 60 * 1000)
      
      // Determine duration label
      const durationLabel = hoursToAdd === 24 ? '1 day' : `${hoursToAdd} hours`
      
      const { error } = await supabase
        .from('visitor_codes')
        .insert({
          user_id: profile.id,
          estate_id: profile.estate_id,
          visitor_name: visitorName.trim(),
          code: code,
          duration: durationLabel,
          expires_at: expiresAt.toISOString(),
          used: false
        })
      
      if (error) {
        console.error('Error creating visitor code:', error)
        alert('Failed to generate code. Please try again.')
      } else {
        setGeneratedCode(code)
        setCodeExpiry(expiresAt)
        setCodeVisitorName(visitorName.trim())
        setCodeDuration(durationLabel)
        setVisitorName('')
      }
    } catch (err) {
      console.error('Error:', err)
    }
    
    setGeneratingCode(false)
  }

  // Copy code to clipboard
  const copyCode = () => {
    if (generatedCode) {
      navigator.clipboard.writeText(generatedCode)
      setCodeCopied(true)
      setTimeout(() => setCodeCopied(false), 2000)
    }
  }

  // Handle Paystack payment
  const handlePayNow = async () => {
    if (totalDue <= 0 || !user?.email) return
    
    setPaymentLoading(true)
    
    try {
      const callbackUrl = `${window.location.origin}/payment/callback`
      
      const response = await fetch('/api/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          amount: totalDue,
          callback_url: callbackUrl,
          type: 'charges'
        })
      })
      
      const data = await response.json()
      
      if (data.authorization_url) {
        // Redirect to Paystack checkout
        window.location.href = data.authorization_url
      } else {
        alert(data.error || 'Failed to initialize payment')
        setPaymentLoading(false)
      }
    } catch (error) {
      console.log('Payment error:', error)
      alert('Failed to initialize payment. Please try again.')
      setPaymentLoading(false)
    }
  }

  // Calculate estimated units when amount changes
  const handleElectricityAmountChange = (value) => {
    setElectricityAmount(value)
    const amount = parseFloat(value)
    if (amount > 0 && estate?.electricity_tariff) {
      const units = amount / estate.electricity_tariff
      setEstimatedUnits(units)
    } else {
      setEstimatedUnits(0)
    }
  }

  // Handle electricity purchase
  const handleBuyElectricity = async () => {
    const amount = parseFloat(electricityAmount)
    
    if (!amount || amount <= 0) {
      alert('Please enter a valid amount')
      return
    }
    
    if (!estate?.electricity_tariff) {
      alert('Estate electricity tariff not configured. Please contact admin.')
      return
    }
    
    if (!user?.email) {
      alert('User email not found')
      return
    }
    
    setBuyingElectricity(true)
    
    try {
      const callbackUrl = `${window.location.origin}/payment/callback`
      const units = amount / estate.electricity_tariff
      
      console.log('🔌 Initiating electricity purchase:', { amount, units, tariff: estate.electricity_tariff })
      
      const response = await fetch('/api/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          amount: amount,
          callback_url: callbackUrl,
          type: 'electricity',
          metadata: {
            type: 'electricity',
            amount: amount,
            units: units,
            tariff: estate.electricity_tariff,
            user_id: user.id
          }
        })
      })
      
      const data = await response.json()
      
      if (data.authorization_url) {
        console.log('🔌 Redirecting to Paystack for electricity payment...')
        // Redirect to Paystack checkout
        window.location.href = data.authorization_url
      } else {
        alert(data.error || 'Failed to initialize payment')
        setBuyingElectricity(false)
      }
    } catch (error) {
      console.log('❌ Electricity payment error:', error)
      alert('Failed to initialize payment. Please try again.')
      setBuyingElectricity(false)
    }
  }

  // Copy token to clipboard
  const copyToken = (token) => {
    navigator.clipboard.writeText(token)
    alert('Token copied to clipboard!')
  }

  // Handle QR token generated callback (for logging/refresh)
  const handleQRGenerated = async (qrToken) => {
    // QR token is already saved by the component, just log for debugging
    console.log('QR token generated successfully')
    // Optionally refresh profile data to get the new qr_token
    if (profile?.id) {
      const { data: updatedProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', profile.id)
        .single()
      
      if (updatedProfile) {
        setProfile(updatedProfile)
      }
    }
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
    <div className="min-h-screen">
      <main className="p-6">
        {/* Status Badge */}
        <div className="flex items-center justify-between gap-3 mb-6 flex-wrap">
          <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
            userStatus === 'active' 
              ? 'bg-green-100 text-green-800' 
              : userStatus === 'grace'
                ? 'bg-yellow-100 text-yellow-800'
                : 'bg-red-100 text-red-800'
          }`}>
            {userStatus === 'active' ? 'Active' : userStatus === 'grace' ? 'Grace Period' : 'Restricted'}
          </span>
          <div className="ml-auto">
            <NotificationBell />
          </div>
        </div>

        {/* Restricted User Warning - Past Grace Period */}
        {userStatus === 'restricted' && (
          <Alert className="mb-6 border-red-500 bg-red-50">
            <Ban className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">
              {statusMessage}
            </AlertDescription>
          </Alert>
        )}

        {/* Grace Period Warning */}
        {userStatus === 'grace' && (
          <Alert className="mb-6 border-yellow-500 bg-yellow-50">
            <AlertTriangle className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              {statusMessage}
            </AlertDescription>
          </Alert>
        )}

        {/* Estate Assignment Warning */}
        {profile && !profile.estate_id && (
          <Alert className="mb-6 border-yellow-500 bg-yellow-50">
            <AlertTriangle className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              You are not assigned to an estate yet. Please contact your administrator.
            </AlertDescription>
          </Alert>
        )}

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {/* Outstanding Balance Card */}
          <Card className={overdueAmount > 0 ? 'border-red-200' : totalDue > 0 ? 'border-yellow-200' : 'border-green-200'}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Billing Summary
              </CardTitle>
              <CardDescription>Your payment status</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Total Outstanding */}
                <div>
                  <p className="text-sm text-muted-foreground">Total Outstanding</p>
                  <div className={`text-3xl font-bold ${totalDue > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {formatNaira(totalDue)}
                  </div>
                </div>
                
                {/* Overdue Amount */}
                {totalDue > 0 && (
                  <div className="pt-3 border-t">
                    <p className="text-sm text-muted-foreground">Overdue Amount</p>
                    <div className={`text-2xl font-bold ${overdueAmount > 0 ? 'text-red-600' : 'text-yellow-600'}`}>
                      {formatNaira(overdueAmount)}
                    </div>
                  </div>
                )}
                
                {/* Status Message */}
                <div className={`text-sm font-medium px-3 py-2 rounded-lg ${
                  totalDue === 0 
                    ? 'bg-green-50 text-green-700'
                    : overdueAmount > 0
                      ? 'bg-red-50 text-red-700'
                      : 'bg-yellow-50 text-yellow-700'
                }`}>
                  {totalDue === 0 
                    ? '✓ All payments up to date'
                    : overdueAmount > 0
                      ? '⚠ You have overdue payments'
                      : '○ You are within grace period'}
                </div>
                
                {/* Pay Now Button */}
                {totalDue > 0 && (
                  <Button 
                    onClick={handlePayNow} 
                    className="w-full mt-2"
                    disabled={paymentLoading}
                  >
                    {paymentLoading ? (
                      <span className="flex items-center gap-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        Processing...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Wallet className="h-4 w-4" />
                        Pay Now - {formatNaira(totalDue)}
                      </span>
                    )}
                  </Button>
                )}
                
                <p className="text-xs text-muted-foreground">
                  {charges.length} pending charge{charges.length !== 1 ? 's' : ''}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Profile Card */}
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Profile
              </CardTitle>
              <CardDescription>Your account information</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p><span className="font-medium">Name:</span> {profile?.full_name || 'N/A'}</p>
                <p><span className="font-medium">Email:</span> {user?.email}</p>
                <p><span className="font-medium">Role:</span> <span className="capitalize">{profile?.role || 'resident'}</span></p>
                {profile?.house_number && (
                  <p><span className="font-medium">House/Unit:</span> {profile.house_number}</p>
                )}
                {profile?.street_name && (
                  <p><span className="font-medium">Street:</span> {profile.street_name}</p>
                )}
                {estate && (
                  <>
                    <p><span className="font-medium">Estate:</span> {estate.name}</p>
                    {estate.address && (
                      <p><span className="font-medium">Address:</span> {estate.address}</p>
                    )}
                  </>
                )}
                <p>
                  <span className="font-medium">Status:</span>{' '}
                  <span className={`capitalize font-medium ${
                    userStatus === 'active' 
                      ? 'text-green-600' 
                      : userStatus === 'grace'
                        ? 'text-yellow-600'
                        : 'text-red-600'
                  }`}>
                    {userStatus === 'grace' ? 'Grace Period' : userStatus}
                  </span>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Resident QR Code */}
          <ResidentQRCode profile={profile} supabase={supabase} onTokenGenerated={handleQRGenerated} />

          {/* Buy Electricity Card (gated by electricity_enabled feature flag) */}
          {features.electricity_enabled && (
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5" />
                Buy Electricity
              </CardTitle>
              <CardDescription>Purchase prepaid electricity units</CardDescription>
            </CardHeader>
            <CardContent>
              {!estate?.electricity_tariff ? (
                <p className="text-sm text-muted-foreground">
                  Electricity tariff not configured. Please contact admin.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="electricityAmount">Amount (₦)</Label>
                    <Input
                      id="electricityAmount"
                      type="number"
                      placeholder="Enter amount"
                      value={electricityAmount}
                      onChange={(e) => handleElectricityAmountChange(e.target.value)}
                      min="1"
                    />
                  </div>
                  
                  {/* Estimated Units Display */}
                  {estimatedUnits > 0 && (
                    <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                      <p className="text-sm text-blue-800 font-medium">
                        You will get: <span className="text-lg font-bold">{estimatedUnits.toFixed(2)}</span> units
                      </p>
                      <p className="text-xs text-blue-600 mt-1">
                        Tariff: {formatNaira(estate.electricity_tariff)}/unit
                      </p>
                    </div>
                  )}
                  
                  <Button 
                    onClick={handleBuyElectricity} 
                    className="w-full"
                    disabled={!electricityAmount || parseFloat(electricityAmount) <= 0 || buyingElectricity}
                  >
                    {buyingElectricity ? (
                      <span className="flex items-center gap-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        Processing...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Zap className="h-4 w-4" />
                        Buy Power
                      </span>
                    )}
                  </Button>
                  
                  {/* Previous Tokens List */}
                  {electricityTokens.length > 0 && (
                    <div className="mt-4 pt-4 border-t">
                      <p className="text-sm font-medium mb-3">Recent Tokens</p>
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {electricityTokens.map((tokenData) => (
                          <div 
                            key={tokenData.id} 
                            className="p-3 bg-gray-50 rounded-lg border text-sm"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div>
                                <p className="font-mono font-bold text-lg">{tokenData.token}</p>
                                <p className="text-xs text-muted-foreground">
                                  {new Date(tokenData.created_at).toLocaleString()}
                                </p>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => copyToken(tokenData.token)}
                                className="h-8"
                              >
                                <Copy className="h-4 w-4" />
                              </Button>
                            </div>
                            <div className="flex gap-4 text-xs text-muted-foreground">
                              <span>Units: {parseFloat(tokenData.units).toFixed(2)}</span>
                              <span>Amount: {formatNaira(tokenData.amount)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
          )}

          {/* Visitor Code Generator Card (gated by visitor_codes_enabled feature flag) */}
          {features.visitor_codes_enabled && (
          <Card className={userStatus === 'restricted' ? 'opacity-60' : ''}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5" />
                Visitor Code
              </CardTitle>
              <CardDescription>Generate access code for visitors</CardDescription>
            </CardHeader>
            <CardContent>
              {!profile?.estate_id ? (
                <p className="text-sm text-muted-foreground">
                  You need to be assigned to an estate to generate visitor codes.
                </p>
              ) : userStatus === 'restricted' ? (
                <p className="text-sm text-red-600">
                  Feature disabled due to outstanding payments.
                </p>
              ) : (
                <form onSubmit={handleGenerateVisitorCode} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="visitorName">Visitor Name</Label>
                    <Input
                      id="visitorName"
                      placeholder="Enter visitor name"
                      value={visitorName}
                      onChange={(e) => setVisitorName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="duration">Valid For</Label>
                    <Select value={duration} onValueChange={setDuration}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select duration" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="2">2 Hours</SelectItem>
                        <SelectItem value="6">6 Hours</SelectItem>
                        <SelectItem value="24">1 Day</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button type="submit" className="w-full" disabled={generatingCode}>
                    {generatingCode ? 'Generating...' : 'Generate Code'}
                  </Button>
                </form>
              )}

              {/* Display Generated Code */}
              {generatedCode && (
                <div className="mt-4 p-4 rounded-lg bg-green-50 border border-green-200">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-green-800">Visitor Code Generated</span>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={copyCode}
                      className="h-8 px-2"
                    >
                      {codeCopied ? (
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-green-700">Visitor:</span>
                      <span className="font-medium text-green-800">{codeVisitorName}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-green-700">Code:</span>
                      <span className="text-2xl font-mono font-bold text-green-700 tracking-widest">{generatedCode}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-green-700">Duration:</span>
                      <span className="font-medium text-green-800">{codeDuration}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-green-700">Expires:</span>
                      <span className="font-medium text-green-800">
                        {codeExpiry?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          )}
        </div>

        {/* Charges List */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Pending Charges
            </CardTitle>
            <CardDescription>Your outstanding payments</CardDescription>
          </CardHeader>
          <CardContent>
            {charges.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <DollarSign className="h-12 w-12 mx-auto mb-2 opacity-20" />
                <p>No pending charges</p>
              </div>
            ) : (
              <div className="space-y-3">
                {charges.map((charge) => (
                  <div 
                    key={charge.id} 
                    className="flex items-center justify-between p-4 rounded-lg bg-muted/50 border"
                  >
                    <div>
                      <p className="font-medium">{charge.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(charge.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-red-600">
                        {formatNaira(parseFloat(charge.amount))}
                      </p>
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                        Pending
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Estate Financial Details */}
        {profile?.estate_id && (
          <div className="mt-6">
            {estate ? (
              <>
                <div className="grid gap-6 md:grid-cols-2">
                  {/* Service Charge */}
                  <Card className="rounded-2xl shadow-md card-hover border-0">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <CreditCard className="h-5 w-5" />
                        Service Charge
                      </CardTitle>
                      <CardDescription>Monthly estate maintenance fee</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold text-primary">
                        {estate.service_charge 
                          ? formatNaira(estate.service_charge)
                          : 'Not set'}
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">per month</p>
                    </CardContent>
                  </Card>

                  {/* Electricity Tariff */}
                  <Card className="rounded-2xl shadow-md card-hover border-0">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Zap className="h-5 w-5" />
                        Electricity Tariff
                      </CardTitle>
                      <CardDescription>Current electricity rate</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold text-primary">
                        {estate.electricity_tariff 
                          ? formatNaira(estate.electricity_tariff)
                          : 'Not set'}
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">per unit</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Estate Rules */}
                {estate.rules && (
                  <Card className="mt-6">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <FileText className="h-5 w-5" />
                        Estate Rules & Terms
                      </CardTitle>
                      <CardDescription>Community guidelines for {estate.name || 'your estate'}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="prose prose-sm max-w-none">
                        <p className="whitespace-pre-wrap text-muted-foreground">{estate.rules}</p>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </>
            ) : (
              <Card className="mt-6">
                <CardContent className="py-8">
                  <div className="text-center text-muted-foreground">
                    <Building2 className="h-12 w-12 mx-auto mb-2 opacity-20" />
                    <p>No estate data available</p>
                    <p className="text-sm mt-1">Estate information could not be loaded</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Terms Acceptance Modal (versioned) */}
        <AlertDialog open={showTermsModal}>
          <AlertDialogContent className="max-w-lg max-h-[90vh] flex flex-col" onEscapeKeyDown={(e) => e.preventDefault()}>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 text-xl">
                <ShieldCheck className="h-6 w-6 text-primary" />
                {termsData?.terms?.title || 'Updated Estate Terms'}
                {termsData?.terms?.version && (
                  <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                    v{termsData.terms.version}
                  </span>
                )}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {termsData?.accepted_version
                  ? `You previously accepted version ${termsData.accepted_version}. The admin has published an updated version — please review and accept to continue.`
                  : 'Please review and accept the estate rules and terms below to continue using your dashboard.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <p className="text-xs text-muted-foreground italic">Scroll to read full agreement</p>
            <div className="flex-1 rounded-md border p-4 bg-muted/30 overflow-y-auto" style={{ maxHeight: '60vh' }}>
              <div className="prose prose-sm max-w-none">
                <p className="whitespace-pre-wrap text-sm text-foreground leading-relaxed">
                  {termsData?.terms?.content || estate?.rules || 'No rules available.'}
                </p>
              </div>
            </div>
            <AlertDialogFooter className="mt-4">
              <Button
                onClick={handleAcceptTerms}
                disabled={accepting}
                className="w-full sm:w-auto"
              >
                {accepting ? (
                  <span className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Accepting...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    Accept & Continue
                  </span>
                )}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </div>
  )
}

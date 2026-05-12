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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Shield, LogOut, Users, Settings, BarChart3, AlertTriangle, UserPlus, Building2, CheckCircle, FileText, Zap, CreditCard, DollarSign, Calendar, Clock, Eye, EyeOff, TrendingUp, Percent, Download, Ban, Sparkles } from 'lucide-react'
import { Textarea } from '@/components/ui/textarea'
import SubscriptionFeatures from '@/components/SubscriptionFeatures'
import AutoBillingSettings from '@/components/AutoBillingSettings'
import CancelChargeDialog from '@/components/CancelChargeDialog'

export default function AdminDashboard() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [estate, setEstate] = useState(null)
  const [loading, setLoading] = useState(true)
  const [users, setUsers] = useState([])
  const [unassignedUsers, setUnassignedUsers] = useState([])
  const [stats, setStats] = useState({ totalUsers: 0, residents: 0, security: 0 })
  
  // Add user dialog state
  const [addUserOpen, setAddUserOpen] = useState(false)
  const [newUserName, setNewUserName] = useState('')
  const [newUserEmail, setNewUserEmail] = useState('')
  const [newUserPhone, setNewUserPhone] = useState('')
  const [newUserRole, setNewUserRole] = useState('resident')
  const [newUserPassword, setNewUserPassword] = useState('')
  const [newUserHouseNumber, setNewUserHouseNumber] = useState('')
  const [newUserStreetName, setNewUserStreetName] = useState('')
  const [addingUser, setAddingUser] = useState(false)
  const [addUserError, setAddUserError] = useState('')
  const [addUserSuccess, setAddUserSuccess] = useState('')
  const [showNewUserPassword, setShowNewUserPassword] = useState(false)

  // Assign user dialog state
  const [assignUserOpen, setAssignUserOpen] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState('')
  const [assigningUser, setAssigningUser] = useState(false)

  // Estate settings state
  const [estateRules, setEstateRules] = useState('')
  const [electricityTariff, setElectricityTariff] = useState('')
  const [serviceCharge, setServiceCharge] = useState('')
  const [gracePeriodDays, setGracePeriodDays] = useState('')
  const [billingCycle, setBillingCycle] = useState('monthly')
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsSaved, setSettingsSaved] = useState(false)

  // Charge management state
  const [chargeTitle, setChargeTitle] = useState('')
  const [chargeAmount, setChargeAmount] = useState('')
  const [chargeTarget, setChargeTarget] = useState('all')
  const [selectedResidentId, setSelectedResidentId] = useState('')
  const [creatingCharge, setCreatingCharge] = useState(false)
  const [chargeSuccess, setChargeSuccess] = useState('')
  const [chargeError, setChargeError] = useState('')
  const [charges, setCharges] = useState([])

  // Financial insights (computed from charges)
  const [totalRevenue, setTotalRevenue] = useState(0)
  const [pendingAmount, setPendingAmount] = useState(0)
  const [collectionRate, setCollectionRate] = useState(0)

  // Feature flags & subscription gating (loaded from /api/features/me)
  // Historical data must remain VISIBLE even when a feature is disabled;
  // only NEW actions get gated.
  const [features, setFeatures] = useState({
    visitor_codes_enabled: true,
    service_charge_enabled: true,
    electricity_enabled: true,
    marketplace_enabled: false,
    community_enabled: false,
  })
  const [featuresLoaded, setFeaturesLoaded] = useState(false)

  // Cancel charge dialog state
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [chargeBeingCancelled, setChargeBeingCancelled] = useState(null)

  const router = useRouter()
  const supabase = createClient()

  const fetchData = async () => {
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

      if (profileData?.estate_id) {
        // Fetch estate info
        const { data: estateData } = await supabase
          .from('estates')
          .select('*')
          .eq('id', profileData.estate_id)
          .single()
        setEstate(estateData)
        
        // Set estate settings for editing
        if (estateData) {
          setEstateRules(estateData.rules || '')
          setElectricityTariff(estateData.electricity_tariff?.toString() || '')
          setServiceCharge(estateData.service_charge?.toString() || '')
          setGracePeriodDays(estateData.grace_period_days?.toString() || '')
          setBillingCycle(estateData.billing_cycle || 'monthly')
        }

        // Fetch users in this estate
        const { data: estateUsers } = await supabase
          .from('profiles')
          .select('*')
          .eq('estate_id', profileData.estate_id)
          .order('created_at', { ascending: false })

        if (estateUsers) {
          setUsers(estateUsers)
          setStats({
            totalUsers: estateUsers.length,
            residents: estateUsers.filter(p => p.role === 'resident').length,
            security: estateUsers.filter(p => p.role === 'security').length,
          })
        }

        // Fetch unassigned users (residents without estate)
        const { data: unassigned } = await supabase
          .from('profiles')
          .select('*')
          .is('estate_id', null)
          .eq('role', 'resident')
          .order('created_at', { ascending: false })

        if (unassigned) {
          setUnassignedUsers(unassigned)
        }

        // Fetch charges for this estate
        const { data: chargesData } = await supabase
          .from('charges')
          .select('*, profiles:user_id(full_name, email)')
          .eq('estate_id', profileData.estate_id)
          .order('created_at', { ascending: false })

        if (chargesData) {
          setCharges(chargesData)
          
          // Calculate financial insights
          const paid = chargesData
            .filter(c => c.status === 'paid')
            .reduce((sum, c) => sum + (parseFloat(c.amount) || 0), 0)
          const pending = chargesData
            .filter(c => c.status === 'pending')
            .reduce((sum, c) => sum + (parseFloat(c.amount) || 0), 0)
          const totalCharged = paid + pending
          
          setTotalRevenue(paid)
          setPendingAmount(pending)
          setCollectionRate(totalCharged > 0 ? Math.round((paid / totalCharged) * 100) : 0)
        }
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [supabase])

  // Load feature flags & subscription gating (separate from estate fetch so it
  // refreshes when a plan changes).
  const loadFeatures = async () => {
    try {
      const res = await fetch('/api/features/me', { cache: 'no-store' })
      if (res.ok) {
        const body = await res.json()
        if (body?.features) setFeatures((prev) => ({ ...prev, ...body.features }))
      }
    } catch (e) {
      console.warn('[admin] loadFeatures error:', e.message)
    } finally {
      setFeaturesLoaded(true)
    }
  }

  useEffect(() => {
    loadFeatures()
  }, [])

  // Add new user (resident or security) via server API route
  const handleAddUser = async (e) => {
    e.preventDefault()
    setAddUserError('')
    setAddUserSuccess('')

    // Client-side validation
    if (!newUserName.trim()) {
      setAddUserError('Full name is required')
      return
    }
    if (!newUserEmail.trim()) {
      setAddUserError('Email is required')
      return
    }
    if (!newUserPassword || newUserPassword.length < 6) {
      setAddUserError('Password must be at least 6 characters')
      return
    }
    if (newUserRole === 'resident' && !newUserHouseNumber.trim()) {
      setAddUserError('House/Unit number is required for residents')
      return
    }

    setAddingUser(true)

    try {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newUserEmail.trim(),
          password: newUserPassword,
          full_name: newUserName.trim(),
          phone: newUserPhone.trim() || null,
          role: newUserRole,
          estate_id: profile.estate_id,
          house_number: newUserHouseNumber.trim() || null,
          street_name: newUserStreetName.trim() || null,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setAddUserError(data.error || 'Failed to create user')
        setAddingUser(false)
        return
      }

      setAddUserSuccess(data.message || `${newUserRole === 'resident' ? 'Resident' : 'Security staff'} added successfully!`)
      setNewUserName('')
      setNewUserEmail('')
      setNewUserPhone('')
      setNewUserPassword('')
      setNewUserRole('resident')
      setNewUserHouseNumber('')
      setNewUserStreetName('')

      // Refresh data so the new user appears immediately
      fetchData()
    } catch (err) {
      console.error('Add user error:', err)
      setAddUserError('An unexpected error occurred. Please try again.')
    }
    setAddingUser(false)
  }

  // Assign existing user to estate
  const handleAssignUser = async () => {
    if (!selectedUserId) return
    setAssigningUser(true)

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ estate_id: profile.estate_id })
        .eq('id', selectedUserId)

      if (error) {
        console.error('Error assigning user:', error)
      } else {
        setAssignUserOpen(false)
        setSelectedUserId('')
        fetchData()
      }
    } catch (err) {
      console.error('Error:', err)
    }
    setAssigningUser(false)
  }

  // Update user role
  const handleUpdateRole = async (userId, newRole) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', userId)

      if (!error) {
        fetchData()
      }
    } catch (err) {
      console.error('Error updating role:', err)
    }
  }

  // Remove user from estate
  const handleRemoveFromEstate = async (userId) => {
    if (!confirm('Remove this user from the estate?')) return

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ estate_id: null })
        .eq('id', userId)

      if (!error) {
        fetchData()
      }
    } catch (err) {
      console.error('Error removing user:', err)
    }
  }

  // Save estate settings
  const handleSaveSettings = async () => {
    setSavingSettings(true)
    setSettingsSaved(false)

    try {
      // Fetch admin profile to get estate_id
      const { data: { user: currentUser } } = await supabase.auth.getUser()
      
      if (!currentUser) {
        console.log('Error: No authenticated user')
        alert('Please log in again')
        setSavingSettings(false)
        return
      }

      const { data: adminProfile, error: profileError } = await supabase
        .from('profiles')
        .select('id, estate_id')
        .eq('id', currentUser.id)
        .single()

      if (profileError) {
        console.log('Error fetching profile:', profileError)
        alert('Failed to fetch profile')
        setSavingSettings(false)
        return
      }

      if (!adminProfile?.estate_id) {
        console.log('Error: No estate_id found in profile')
        alert('You are not assigned to an estate')
        setSavingSettings(false)
        return
      }

      console.log('Updating estate with ID:', adminProfile.estate_id)

      // Update estates table using profile.estate_id
      const { error: updateError } = await supabase
        .from('estates')
        .update({
          rules: estateRules,
          electricity_tariff: electricityTariff ? parseFloat(electricityTariff) : null,
          service_charge: serviceCharge ? parseFloat(serviceCharge) : null,
          grace_period_days: gracePeriodDays ? parseInt(gracePeriodDays) : null,
          billing_cycle: billingCycle || 'monthly'
        })
        .eq('id', adminProfile.estate_id)

      if (updateError) {
        console.log('Error saving settings:', updateError)
        alert('Failed to save settings: ' + updateError.message)
      } else {
        console.log('Settings saved successfully')
        setSettingsSaved(true)
        // Refresh estate data
        fetchData()
        setTimeout(() => setSettingsSaved(false), 3000)
      }
    } catch (err) {
      console.log('Unexpected error:', err)
      alert('An unexpected error occurred')
    }
    setSavingSettings(false)
  }

  // Format currency in Nigerian Naira
  const formatNaira = (amount) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount).replace('NGN', '₦')
  }

  // Create charge for user(s)
  const handleCreateCharge = async (e) => {
    e.preventDefault()
    setChargeError('')
    setChargeSuccess('')

    // Validation
    const amount = parseFloat(chargeAmount)
    if (!chargeTitle.trim()) {
      setChargeError('Please enter a charge title')
      return
    }
    if (!amount || amount <= 0) {
      setChargeError('Amount must be greater than 0')
      return
    }
    if (chargeTarget === 'single' && !selectedResidentId) {
      setChargeError('Please select a resident')
      return
    }

    setCreatingCharge(true)

    try {
      // Calculate dates based on estate settings
      const dueDate = new Date()
      const gracePeriodDays = estate?.grace_period_days || 0
      const graceEndDate = new Date(dueDate.getTime() + gracePeriodDays * 24 * 60 * 60 * 1000)
      const billingPeriod = estate?.billing_cycle || 'monthly'

      if (chargeTarget === 'single') {
        // Create charge for single user
        const { error } = await supabase
          .from('charges')
          .insert({
            user_id: selectedResidentId,
            estate_id: profile.estate_id,
            title: chargeTitle.trim(),
            amount: amount,
            status: 'pending',
            due_date: dueDate.toISOString(),
            grace_end_date: graceEndDate.toISOString(),
            billing_period: billingPeriod
          })

        if (error) {
          setChargeError('Failed to create charge')
          setCreatingCharge(false)
          return
        }
        setChargeSuccess('Charge created successfully')
      } else {
        // Create charge for all residents
        const residents = users.filter(u => u.role === 'resident')
        
        if (residents.length === 0) {
          setChargeError('No residents found in this estate')
          setCreatingCharge(false)
          return
        }

        const chargesData = residents.map(resident => ({
          user_id: resident.id,
          estate_id: profile.estate_id,
          title: chargeTitle.trim(),
          amount: amount,
          status: 'pending',
          due_date: dueDate.toISOString(),
          grace_end_date: graceEndDate.toISOString(),
          billing_period: billingPeriod
        }))

        const { error } = await supabase
          .from('charges')
          .insert(chargesData)

        if (error) {
          setChargeError('Failed to create charges')
          setCreatingCharge(false)
          return
        }
        setChargeSuccess(`Charges created for ${residents.length} resident(s)`)
      }

      // Reset form and refresh data
      setChargeTitle('')
      setChargeAmount('')
      setChargeTarget('all')
      setSelectedResidentId('')
      fetchData()
    } catch (err) {
      setChargeError('An unexpected error occurred')
    }
    setCreatingCharge(false)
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
        {/* Estate Assignment Warning */}
        {profile && !profile.estate_id && (
          <Alert className="mb-6 border-yellow-500 bg-yellow-50">
            <AlertTriangle className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              You are not assigned to an estate yet. Please contact your administrator.
            </AlertDescription>
          </Alert>
        )}

        <div className="mb-6">
          <h2 className="text-2xl font-bold">Welcome, {profile?.full_name || 'Admin'}!</h2>
          {estate && (
            <p className="text-muted-foreground flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              {estate.name}
              {estate.address && (
                <span className="text-sm text-muted-foreground/70">— {estate.address}</span>
              )}
            </p>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.totalUsers}</div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Residents</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.residents}</div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Security Staff</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.security}</div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Unassigned Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{unassignedUsers.length}</div>
            </CardContent>
          </Card>
        </div>

        {/* Subscriptions & Features + Estate Wallet */}
        {profile?.estate_id && (
          <div className="mb-8">
            <SubscriptionFeatures />
          </div>
        )}

        {/* Financial Insights Cards */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Financial Insights
          </h3>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open('/api/admin/export', '_blank')}
          >
            <Download className="h-4 w-4 mr-2" />
            Download Report
          </Button>
        </div>
        <div className="grid gap-6 md:grid-cols-3 mb-8">
          <Card className="rounded-2xl shadow-md card-hover border-0 border-l-4 border-l-green-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-green-500" />
                Total Revenue
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">{formatNaira(totalRevenue)}</div>
              <p className="text-xs text-muted-foreground mt-1">From paid charges</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-md card-hover border-0 border-l-4 border-l-yellow-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-yellow-500" />
                Pending Payments
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-yellow-600">{formatNaira(pendingAmount)}</div>
              <p className="text-xs text-muted-foreground mt-1">Awaiting payment</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-md card-hover border-0 border-l-4 border-l-blue-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Percent className="h-4 w-4 text-blue-500" />
                Collection Rate
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600">{collectionRate}%</div>
              <p className="text-xs text-muted-foreground mt-1">Paid vs total charged</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* User Management */}
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Estate Users
                  </CardTitle>
                  <CardDescription>Manage residents and security staff</CardDescription>
                </div>
                <div className="flex gap-2">
                  {/* Assign Existing User Dialog */}
                  <Dialog open={assignUserOpen} onOpenChange={setAssignUserOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" disabled={unassignedUsers.length === 0}>
                        Assign User
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Assign User to Estate</DialogTitle>
                        <DialogDescription>
                          Select an unassigned user to add to your estate
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a user" />
                          </SelectTrigger>
                          <SelectContent>
                            {unassignedUsers.map((u) => (
                              <SelectItem key={u.id} value={u.id}>
                                {u.full_name} ({u.email})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <DialogFooter>
                        <Button onClick={handleAssignUser} disabled={!selectedUserId || assigningUser}>
                          {assigningUser ? 'Assigning...' : 'Assign to Estate'}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>

                  {/* Add New User Dialog */}
                  <Dialog open={addUserOpen} onOpenChange={setAddUserOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm">
                        <UserPlus className="h-4 w-4 mr-2" />
                        Add User
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-h-[85vh] flex flex-col">
                      <DialogHeader>
                        <DialogTitle>Add New User</DialogTitle>
                        <DialogDescription>
                          Create a new resident or security staff member
                        </DialogDescription>
                      </DialogHeader>
                      <form onSubmit={handleAddUser} className="flex flex-col flex-1 min-h-0">
                        <div className="space-y-4 py-4 overflow-y-auto pr-1" style={{ maxHeight: '70vh' }}>
                          {addUserError && (
                            <Alert variant="destructive">
                              <AlertDescription>{addUserError}</AlertDescription>
                            </Alert>
                          )}
                          {addUserSuccess && (
                            <Alert>
                              <CheckCircle className="h-4 w-4" />
                              <AlertDescription>{addUserSuccess}</AlertDescription>
                            </Alert>
                          )}
                          <div className="space-y-2">
                            <Label>Role</Label>
                            <Select value={newUserRole} onValueChange={setNewUserRole}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="resident">Resident</SelectItem>
                                <SelectItem value="security">Security</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>Full Name</Label>
                            <Input
                              value={newUserName}
                              onChange={(e) => setNewUserName(e.target.value)}
                              placeholder="John Doe"
                              required
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Email</Label>
                            <Input
                              type="email"
                              value={newUserEmail}
                              onChange={(e) => setNewUserEmail(e.target.value)}
                              placeholder="user@example.com"
                              required
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Phone</Label>
                            <Input
                              type="tel"
                              value={newUserPhone}
                              onChange={(e) => setNewUserPhone(e.target.value)}
                              placeholder="+1 234 567 8900"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>House / Unit Number {newUserRole === 'resident' && <span className="text-red-500">*</span>}</Label>
                            <Input
                              value={newUserHouseNumber}
                              onChange={(e) => setNewUserHouseNumber(e.target.value)}
                              placeholder="e.g. A12, Unit 5, House 3"
                              required={newUserRole === 'resident'}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Street Name <span className="text-muted-foreground text-xs">(optional)</span></Label>
                            <Input
                              value={newUserStreetName}
                              onChange={(e) => setNewUserStreetName(e.target.value)}
                              placeholder="e.g. Palm Avenue"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Password</Label>
                            <div className="relative">
                              <Input
                                type={showNewUserPassword ? 'text' : 'password'}
                                value={newUserPassword}
                                onChange={(e) => setNewUserPassword(e.target.value)}
                                placeholder="Temporary password"
                                required
                                className="pr-10"
                              />
                              <button
                                type="button"
                                onClick={() => setShowNewUserPassword(!showNewUserPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                                tabIndex={-1}
                              >
                                {showNewUserPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                          </div>
                        </div>
                        <DialogFooter className="gap-2 pt-4">
                          <Button type="button" variant="outline" onClick={() => setAddUserOpen(false)}>
                            Cancel
                          </Button>
                          <Button type="submit" disabled={addingUser}>
                            {addingUser ? 'Adding...' : 'Add User'}
                          </Button>
                        </DialogFooter>
                      </form>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {users.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">No users in this estate</p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {users.map((u) => (
                    <div key={u.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
                      <div>
                        <p className="font-medium">{u.full_name}</p>
                        <p className="text-sm text-muted-foreground">{u.email}</p>
                        {(u.house_number || u.street_name) && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {u.house_number && <span>Unit {u.house_number}</span>}
                            {u.house_number && u.street_name && <span>, </span>}
                            {u.street_name && <span>{u.street_name}</span>}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {u.id !== profile?.id ? (
                          <>
                            <Select
                              value={u.role}
                              onValueChange={(value) => handleUpdateRole(u.id, value)}
                            >
                              <SelectTrigger className="w-28 h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="resident">Resident</SelectItem>
                                <SelectItem value="security">Security</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:text-red-700"
                              onClick={() => handleRemoveFromEstate(u.id)}
                            >
                              Remove
                            </Button>
                          </>
                        ) : (
                          <span className="text-sm px-2 py-1 bg-primary/10 text-primary rounded">
                            Admin (You)
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Estate Info */}
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Estate Information
              </CardTitle>
              <CardDescription>Your estate details</CardDescription>
            </CardHeader>
            <CardContent>
              {estate ? (
                <div className="space-y-4">
                  <div>
                    <Label className="text-muted-foreground">Estate Name</Label>
                    <p className="font-medium">{estate.name}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Address</Label>
                    <p className="font-medium">{estate.address}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Phone</Label>
                    <p className="font-medium">{estate.phone || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Estate ID</Label>
                    <p className="font-mono text-sm">{estate.id}</p>
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground">No estate information available</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Estate Settings Section */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Estate Settings
            </CardTitle>
            <CardDescription>Manage rules and tariffs for your estate</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 md:grid-cols-2">
              {/* Rules & Terms */}
              <div className="space-y-2">
                <Label htmlFor="rules" className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Rules & Terms
                </Label>
                <Textarea
                  id="rules"
                  placeholder="Enter estate rules and terms..."
                  value={estateRules}
                  onChange={(e) => setEstateRules(e.target.value)}
                  rows={6}
                  className="resize-none"
                />
                <p className="text-xs text-muted-foreground">
                  These rules will be visible to all residents
                </p>
              </div>

              {/* Electricity Tariff */}
              <div className="space-y-4">
                {!features.electricity_enabled && (
                  <Alert className="border-yellow-300 bg-yellow-50">
                    <AlertTriangle className="h-4 w-4 text-yellow-600" />
                    <AlertDescription className="text-yellow-800 text-xs">
                      Electricity module is disabled on your current plan. Past data remains visible.
                    </AlertDescription>
                  </Alert>
                )}
                <div className="space-y-2">
                  <Label htmlFor="tariff" className="flex items-center gap-2">
                    <Zap className="h-4 w-4" />
                    Electricity Tariff
                  </Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₦</span>
                    <Input
                      id="tariff"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={electricityTariff}
                      onChange={(e) => setElectricityTariff(e.target.value)}
                      className="pl-8"
                      disabled={!features.electricity_enabled}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Price per unit of electricity (₦/unit)
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="serviceCharge" className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4" />
                    Service Charge
                  </Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₦</span>
                    <Input
                      id="serviceCharge"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={serviceCharge}
                      onChange={(e) => setServiceCharge(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Monthly service charge per resident
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="gracePeriod" className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Grace Period
                  </Label>
                  <div className="relative">
                    <Input
                      id="gracePeriod"
                      type="number"
                      min="0"
                      placeholder="0"
                      value={gracePeriodDays}
                      onChange={(e) => setGracePeriodDays(e.target.value)}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">days</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Grace period allows residents extra days after due date before restrictions apply
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="billingCycle" className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Billing Cycle
                  </Label>
                  <Select value={billingCycle} onValueChange={setBillingCycle}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select billing cycle" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="quarterly">Quarterly (3 months)</SelectItem>
                      <SelectItem value="biannual">Bi-Annual (6 months)</SelectItem>
                      <SelectItem value="yearly">Yearly (12 months)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    How often residents are billed for service charges
                  </p>
                </div>

                {/* Current Values Display */}
                {estate && (
                  <div className="p-3 rounded-lg bg-muted/50 space-y-1">
                    <p className="text-sm font-medium">Current Values:</p>
                    <p className="text-sm text-muted-foreground">
                      Tariff: {estate.electricity_tariff ? `₦${Number(estate.electricity_tariff).toLocaleString()}/unit` : 'Not set'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Service Charge: {estate.service_charge ? `₦${Number(estate.service_charge).toLocaleString()}` : 'Not set'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Grace Period: {estate.grace_period_days ? `${estate.grace_period_days} days` : 'Not set'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Billing Cycle: {estate.billing_cycle ? estate.billing_cycle.charAt(0).toUpperCase() + estate.billing_cycle.slice(1) : 'Monthly'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center gap-4">
              <Button onClick={handleSaveSettings} disabled={savingSettings}>
                {savingSettings ? 'Saving...' : 'Save Settings'}
              </Button>
              {settingsSaved && (
                <span className="flex items-center gap-1 text-sm text-green-600">
                  <CheckCircle className="h-4 w-4" />
                  Settings saved successfully
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Charge Management Section */}
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* Create Charge */}
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Create Charge
              </CardTitle>
              <CardDescription>Bill residents for services or fees</CardDescription>
            </CardHeader>
            <CardContent>
              {!features.service_charge_enabled && (
                <Alert className="mb-4 border-yellow-300 bg-yellow-50">
                  <AlertTriangle className="h-4 w-4 text-yellow-600" />
                  <AlertDescription className="text-yellow-800">
                    Service Charges module is disabled on your current plan. You can still view
                    existing charges below, but new ones cannot be created until you upgrade.
                  </AlertDescription>
                </Alert>
              )}
              <form onSubmit={handleCreateCharge} className={`space-y-4 ${!features.service_charge_enabled ? 'opacity-60 pointer-events-none' : ''}`} aria-disabled={!features.service_charge_enabled}>
                {chargeError && (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{chargeError}</AlertDescription>
                  </Alert>
                )}
                {chargeSuccess && (
                  <Alert>
                    <CheckCircle className="h-4 w-4" />
                    <AlertDescription>{chargeSuccess}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label htmlFor="chargeTitle">Charge Title</Label>
                  <Select value={chargeTitle} onValueChange={setChargeTitle}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select or type charge title" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Service Charge">Service Charge</SelectItem>
                      <SelectItem value="Electricity">Electricity</SelectItem>
                      <SelectItem value="Security Levy">Security Levy</SelectItem>
                      <SelectItem value="Maintenance Fee">Maintenance Fee</SelectItem>
                      <SelectItem value="Fine">Fine</SelectItem>
                      <SelectItem value="Water Bill">Water Bill</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="chargeAmount">Amount</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₦</span>
                    <Input
                      id="chargeAmount"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={chargeAmount}
                      onChange={(e) => setChargeAmount(e.target.value)}
                      className="pl-8"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Assign To</Label>
                  <Select value={chargeTarget} onValueChange={setChargeTarget}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Residents ({users.filter(u => u.role === 'resident').length})</SelectItem>
                      <SelectItem value="single">Single Resident</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {chargeTarget === 'single' && (
                  <div className="space-y-2">
                    <Label>Select Resident</Label>
                    <Select value={selectedResidentId} onValueChange={setSelectedResidentId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a resident" />
                      </SelectTrigger>
                      <SelectContent>
                        {users.filter(u => u.role === 'resident').map((resident) => (
                          <SelectItem key={resident.id} value={resident.id}>
                            {resident.full_name} ({resident.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={creatingCharge || !features.service_charge_enabled}>
                  {creatingCharge ? 'Creating...' : 'Create Charge'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Charges List */}
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Recent Charges
              </CardTitle>
              <CardDescription>All charges in your estate</CardDescription>
            </CardHeader>
            <CardContent>
              {charges.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <DollarSign className="h-12 w-12 mx-auto mb-2 opacity-20" />
                  <p>No charges created yet</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto">
                  {charges.map((charge) => {
                    const isCancelled = charge.cancelled || charge.status === 'cancelled'
                    const isPaid = charge.status === 'paid'
                    return (
                    <div key={charge.id} className={`p-4 rounded-lg border ${isCancelled ? 'bg-gray-50 opacity-80' : 'bg-muted/50'}`}>
                      <div className="flex items-start justify-between mb-2 flex-wrap gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium">{charge.title}</p>
                            {charge.auto_generated && (
                              <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 border border-blue-200">
                                <Sparkles className="h-3 w-3" />
                                Auto
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {charge.profiles?.full_name || 'Unknown User'}
                          </p>
                          {isCancelled && charge.cancelled_reason && (
                            <p className="text-xs text-gray-500 italic mt-1">
                              Cancelled: {charge.cancelled_reason}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className={`font-bold text-lg ${isCancelled ? 'line-through text-muted-foreground' : ''}`}>
                            {formatNaira(parseFloat(charge.amount))}
                          </p>
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            isPaid
                              ? 'bg-green-100 text-green-800'
                              : isCancelled
                                ? 'bg-gray-200 text-gray-700'
                                : 'bg-yellow-100 text-yellow-800'
                          }`}>
                            {isCancelled ? 'cancelled' : charge.status}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground border-t pt-2 mt-2">
                        <div>
                          <span className="block font-medium text-foreground">Due Date</span>
                          {charge.due_date
                            ? new Date(charge.due_date).toLocaleDateString()
                            : 'N/A'}
                        </div>
                        <div>
                          <span className="block font-medium text-foreground">Grace End</span>
                          {charge.grace_end_date
                            ? new Date(charge.grace_end_date).toLocaleDateString()
                            : 'N/A'}
                        </div>
                        <div>
                          <span className="block font-medium text-foreground">Period</span>
                          {charge.billing_period
                            ? charge.billing_period.charAt(0).toUpperCase() + charge.billing_period.slice(1)
                            : 'N/A'}
                        </div>
                      </div>
                      {!isPaid && !isCancelled && (
                        <div className="mt-2 flex justify-end">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50 h-7 text-xs"
                            onClick={() => { setChargeBeingCancelled(charge); setCancelDialogOpen(true) }}
                          >
                            <Ban className="h-3.5 w-3.5 mr-1" />
                            Cancel
                          </Button>
                        </div>
                      )}
                    </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          {/* Auto-Charge Settings (structure prep only - no cron yet) */}
          {profile?.estate_id && (
            <div className="mt-6">
              <AutoBillingSettings disabled={!features.service_charge_enabled} />
            </div>
          )}
        </div>

        {/* Cancel charge dialog (mounted once, controlled) */}
        <CancelChargeDialog
          charge={chargeBeingCancelled}
          open={cancelDialogOpen}
          onOpenChange={(v) => {
            setCancelDialogOpen(v)
            if (!v) setChargeBeingCancelled(null)
          }}
          onCancelled={(updatedCharge) => {
            // Patch the local charges list with the cancelled record.
            setCharges((prev) =>
              prev.map((c) => (c.id === updatedCharge.id ? { ...c, ...updatedCharge } : c))
            )
            // Re-fetch financial insights since pending dropped.
            fetchData()
            setChargeBeingCancelled(null)
          }}
        />
      </main>
    </div>
  )
}

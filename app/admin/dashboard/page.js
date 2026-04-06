'use client'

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
import { Shield, LogOut, Users, Settings, BarChart3, AlertTriangle, UserPlus, Building2, CheckCircle, FileText, Zap, CreditCard } from 'lucide-react'
import { Textarea } from '@/components/ui/textarea'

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
  const [addingUser, setAddingUser] = useState(false)
  const [addUserError, setAddUserError] = useState('')
  const [addUserSuccess, setAddUserSuccess] = useState('')

  // Assign user dialog state
  const [assignUserOpen, setAssignUserOpen] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState('')
  const [assigningUser, setAssigningUser] = useState(false)

  // Estate settings state
  const [estateRules, setEstateRules] = useState('')
  const [electricityTariff, setElectricityTariff] = useState('')
  const [serviceCharge, setServiceCharge] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsSaved, setSettingsSaved] = useState(false)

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
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [supabase])

  // Add new user (resident or security)
  const handleAddUser = async (e) => {
    e.preventDefault()
    setAddUserError('')
    setAddUserSuccess('')
    setAddingUser(true)

    try {
      // Create auth user via signUp (they'll need to confirm email)
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: newUserEmail,
        password: newUserPassword,
        options: {
          data: {
            full_name: newUserName,
            role: newUserRole,
          },
        },
      })

      if (signUpError) {
        setAddUserError(signUpError.message)
        setAddingUser(false)
        return
      }

      if (authData.user) {
        // Create profile with estate_id
        const { error: profileError } = await supabase
          .from('profiles')
          .insert({
            id: authData.user.id,
            email: newUserEmail,
            full_name: newUserName,
            phone: newUserPhone,
            role: newUserRole,
            estate_id: profile.estate_id,
            created_at: new Date().toISOString(),
          })

        if (profileError) {
          setAddUserError('Failed to create user profile')
          setAddingUser(false)
          return
        }

        setAddUserSuccess(`${newUserRole === 'resident' ? 'Resident' : 'Security staff'} added successfully!`)
        setNewUserName('')
        setNewUserEmail('')
        setNewUserPhone('')
        setNewUserPassword('')
        setNewUserRole('resident')
        
        // Refresh data
        fetchData()
      }
    } catch (err) {
      setAddUserError('An unexpected error occurred')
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
    if (!estate?.id) return
    setSavingSettings(true)
    setSettingsSaved(false)

    try {
      const { error } = await supabase
        .from('estates')
        .update({
          rules: estateRules,
          electricity_tariff: electricityTariff ? parseFloat(electricityTariff) : null,
          service_charge: serviceCharge ? parseFloat(serviceCharge) : null
        })
        .eq('id', estate.id)

      if (error) {
        console.error('Error saving settings:', error)
        alert('Failed to save settings')
      } else {
        setSettingsSaved(true)
        setTimeout(() => setSettingsSaved(false), 3000)
      }
    } catch (err) {
      console.error('Error:', err)
    }
    setSavingSettings(false)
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
            <Shield className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-bold">Admin Dashboard</h1>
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

        <div className="mb-6">
          <h2 className="text-2xl font-bold">Welcome, {profile?.full_name || 'Admin'}!</h2>
          {estate && (
            <p className="text-muted-foreground flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              {estate.name}
            </p>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.totalUsers}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Residents</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.residents}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Security Staff</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.security}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Unassigned Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{unassignedUsers.length}</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* User Management */}
          <Card>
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
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add New User</DialogTitle>
                        <DialogDescription>
                          Create a new resident or security staff member
                        </DialogDescription>
                      </DialogHeader>
                      <form onSubmit={handleAddUser}>
                        <div className="space-y-4 py-4">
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
                            <Label>Password</Label>
                            <Input
                              type="password"
                              value={newUserPassword}
                              onChange={(e) => setNewUserPassword(e.target.value)}
                              placeholder="Temporary password"
                              required
                            />
                          </div>
                        </div>
                        <DialogFooter>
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
          <Card>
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
      </main>
    </div>
  )
}

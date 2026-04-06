'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Home, LogOut, User, AlertTriangle, DollarSign, CreditCard, Ban } from 'lucide-react'

export default function ResidentDashboard() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [charges, setCharges] = useState([])
  const [totalDue, setTotalDue] = useState(0)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const supabase = createClient()

  // Determine user status based on total_due
  const userStatus = totalDue > 0 ? 'restricted' : 'active'

  useEffect(() => {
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

        // Fetch pending charges using profile.id and estate_id
        if (profileData) {
          let chargesQuery = supabase
            .from('charges')
            .select('id, title, amount, status, created_at')
            .eq('user_id', profileData.id)
            .eq('status', 'pending')

          // Filter by estate_id if user has one assigned
          if (profileData.estate_id) {
            chargesQuery = chargesQuery.eq('estate_id', profileData.estate_id)
          }

          const { data: chargesData } = await chargesQuery.order('created_at', { ascending: false })

          if (chargesData) {
            setCharges(chargesData)
            // Calculate total due
            const total = chargesData.reduce((sum, charge) => sum + (parseFloat(charge.amount) || 0), 0)
            setTotalDue(total)
          }
        }
      }
      setLoading(false)
    }

    fetchData()
  }, [supabase])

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
            <Home className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-bold">Resident Dashboard</h1>
          </div>
          <div className="flex items-center gap-4">
            {/* Status Badge */}
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
              userStatus === 'active' 
                ? 'bg-green-100 text-green-800' 
                : 'bg-red-100 text-red-800'
            }`}>
              {userStatus === 'active' ? 'Active' : 'Restricted'}
            </span>
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Restricted User Warning */}
        {userStatus === 'restricted' && (
          <Alert className="mb-6 border-red-500 bg-red-50">
            <Ban className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">
              You have outstanding payments. Some features are disabled.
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

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Outstanding Balance Card */}
          <Card className={totalDue > 0 ? 'border-red-200' : 'border-green-200'}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Outstanding Balance
              </CardTitle>
              <CardDescription>Your current amount due</CardDescription>
            </CardHeader>
            <CardContent>
              <div className={`text-4xl font-bold ${totalDue > 0 ? 'text-red-600' : 'text-green-600'}`}>
                ${totalDue.toFixed(2)}
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                {totalDue > 0 
                  ? `${charges.length} pending charge${charges.length !== 1 ? 's' : ''}`
                  : 'All payments up to date'}
              </p>
            </CardContent>
          </Card>

          {/* Profile Card */}
          <Card>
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
                <p><span className="font-medium">Status:</span> <span className={`capitalize font-medium ${userStatus === 'active' ? 'text-green-600' : 'text-red-600'}`}>{userStatus}</span></p>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions Card */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common tasks</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button 
                variant="outline" 
                className="w-full justify-start"
                disabled={userStatus === 'restricted'}
              >
                Submit Maintenance Request
              </Button>
              <Button variant="outline" className="w-full justify-start">
                View Announcements
              </Button>
              <Button variant="outline" className="w-full justify-start">
                Contact Management
              </Button>
            </CardContent>
          </Card>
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
                        ${parseFloat(charge.amount).toFixed(2)}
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
      </main>
    </div>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ShieldCheck, LogOut, Scan, Clock, CheckCircle, AlertTriangle } from 'lucide-react'

export default function SecurityScan() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [scanId, setScanId] = useState('')
  const [scanResult, setScanResult] = useState(null)
  const [recentScans, setRecentScans] = useState([])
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

  const handleScan = () => {
    if (!scanId.trim()) return
    
    // Simulate scan result
    const result = {
      id: scanId,
      status: 'valid',
      name: 'John Doe',
      unit: 'A-101',
      timestamp: new Date().toLocaleString(),
    }
    setScanResult(result)
    setRecentScans(prev => [result, ...prev].slice(0, 5))
    setScanId('')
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
            <h1 className="text-xl font-bold">Security Portal</h1>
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
          <h2 className="text-2xl font-bold">Welcome, {profile?.full_name || 'Security'}!</h2>
          <p className="text-muted-foreground">Access verification and monitoring station.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Scan className="h-5 w-5" />
                ID Scanner
              </CardTitle>
              <CardDescription>Verify resident or visitor access</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="scanId">Enter ID or Badge Number</Label>
                <div className="flex gap-2">
                  <Input
                    id="scanId"
                    placeholder="Enter ID..."
                    value={scanId}
                    onChange={(e) => setScanId(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleScan()}
                  />
                  <Button onClick={handleScan}>
                    <Scan className="h-4 w-4 mr-2" />
                    Scan
                  </Button>
                </div>
              </div>

              {scanResult && (
                <div className="p-4 rounded-lg bg-green-50 border border-green-200">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                    <span className="font-medium text-green-800">Access Granted</span>
                  </div>
                  <div className="text-sm text-green-700 space-y-1">
                    <p><span className="font-medium">Name:</span> {scanResult.name}</p>
                    <p><span className="font-medium">Unit:</span> {scanResult.unit}</p>
                    <p><span className="font-medium">ID:</span> {scanResult.id}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Recent Scans
              </CardTitle>
              <CardDescription>Latest access verifications</CardDescription>
            </CardHeader>
            <CardContent>
              {recentScans.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  No scans recorded yet
                </p>
              ) : (
                <div className="space-y-3">
                  {recentScans.map((scan, index) => (
                    <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div>
                        <p className="font-medium">{scan.name}</p>
                        <p className="text-sm text-muted-foreground">ID: {scan.id} | Unit: {scan.unit}</p>
                      </div>
                      <div className="text-right">
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Valid
                        </span>
                        <p className="text-xs text-muted-foreground mt-1">{scan.timestamp}</p>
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

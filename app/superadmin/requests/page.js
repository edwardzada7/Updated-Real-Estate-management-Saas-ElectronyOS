'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Building2,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  UserPlus,
  AlertCircle,
  Shield,
} from 'lucide-react'
import DashboardLayout from '@/components/dashboard-layout'

export default function SuperadminRequestsPage() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionLoading, setActionLoading] = useState(null)

  // Dialog state for "Create Account"
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [password, setPassword] = useState('')
  const [dialogError, setDialogError] = useState('')
  const [dialogSuccess, setDialogSuccess] = useState('')

  const fetchRequests = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/superadmin/requests')
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to fetch requests')
        return
      }
      setRequests(data.requests || [])
    } catch (err) {
      console.error('Fetch error:', err)
      setError('Failed to load requests')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRequests()
  }, [fetchRequests])

  const handleReject = async (requestId) => {
    if (!confirm('Are you sure you want to reject this request?')) return
    setActionLoading(requestId)
    try {
      const res = await fetch('/api/superadmin/requests/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: requestId }),
      })
      const data = await res.json()
      if (!res.ok) {
        alert(data.error || 'Failed to reject')
        return
      }
      fetchRequests()
    } catch (err) {
      alert('Failed to reject request')
    } finally {
      setActionLoading(null)
    }
  }

  const openCreateDialog = (req) => {
    setSelectedRequest(req)
    setPassword('')
    setDialogError('')
    setDialogSuccess('')
    setDialogOpen(true)
  }

  const handleCreateAccount = async () => {
    if (!password || password.length < 6) {
      setDialogError('Password must be at least 6 characters')
      return
    }
    setDialogError('')
    setDialogSuccess('')
    setActionLoading(selectedRequest.id)

    try {
      const res = await fetch('/api/superadmin/requests/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: selectedRequest.id,
          password,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setDialogError(data.error || 'Failed to create account')
        setActionLoading(null)
        return
      }
      setDialogSuccess('Account created successfully!')
      setTimeout(() => {
        setDialogOpen(false)
        fetchRequests()
      }, 1500)
    } catch (err) {
      setDialogError('Failed to create account')
    } finally {
      setActionLoading(null)
    }
  }

  const getStatusBadge = (rawStatus) => {
    const status = (rawStatus || '').toLowerCase()
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
            <CheckCircle2 className="h-3 w-3" />
            Approved
          </span>
        )
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200">
            <XCircle className="h-3 w-3" />
            Rejected
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="h-3 w-3" />
            Pending
          </span>
        )
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const pendingCount = requests.filter((r) => (r.status || '').toLowerCase() === 'pending').length
  const approvedCount = requests.filter((r) => (r.status || '').toLowerCase() === 'approved').length

  return (
    <DashboardLayout role="superadmin" pageTitle="Estate Access Requests">
      <div className="max-w-6xl mx-auto">
        {/* Top actions */}
        <div className="flex justify-end mb-6">
          <Button variant="outline" size="sm" onClick={fetchRequests} disabled={loading} className="rounded-xl">
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardContent className="pt-6">
              <div className="text-sm text-muted-foreground">Total Requests</div>
              <div className="text-3xl font-bold mt-1">{requests.length}</div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardContent className="pt-6">
              <div className="text-sm text-muted-foreground">Pending</div>
              <div className="text-3xl font-bold mt-1 text-amber-600">{pendingCount}</div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-md card-hover border-0">
            <CardContent className="pt-6">
              <div className="text-sm text-muted-foreground">Approved</div>
              <div className="text-3xl font-bold mt-1 text-green-600">
                {approvedCount}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Error */}
        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Table */}
        <Card className="rounded-2xl shadow-md border-0">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">All Requests</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-16 text-muted-foreground">
                <RefreshCw className="h-5 w-5 animate-spin mr-2" />
                Loading requests...
              </div>
            ) : requests.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                <Building2 className="h-10 w-10 mb-3 opacity-40" />
                <p className="text-base font-medium">No requests found</p>
                <p className="text-sm mt-1">Estate access requests will appear here</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="font-semibold">Estate Name</TableHead>
                      <TableHead className="font-semibold">Representative</TableHead>
                      <TableHead className="font-semibold">Email</TableHead>
                      <TableHead className="font-semibold">Phone</TableHead>
                      <TableHead className="font-semibold">Status</TableHead>
                      <TableHead className="font-semibold">Date</TableHead>
                      <TableHead className="font-semibold text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {requests.map((req) => {
                      const status = (req.status || '').toLowerCase()
                      return (
                        <TableRow key={req.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{req.estate_name || '—'}</p>
                              {req.estate_address && (
                                <p className="text-xs text-muted-foreground mt-0.5">{req.estate_address}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{req.representative_name || '—'}</TableCell>
                          <TableCell className="text-muted-foreground">{req.email || '—'}</TableCell>
                          <TableCell>
                            <div>
                              <p className="text-muted-foreground">{req.phone || '—'}</p>
                              {req.whatsapp_number && (
                                <p className="text-xs text-green-600 mt-0.5">WA: {req.whatsapp_number}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{getStatusBadge(req.status)}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {formatDate(req.created_at)}
                          </TableCell>
                          <TableCell>
                            {status === 'pending' ? (
                              <div className="flex items-center gap-3">
                                <Button
                                  size="sm"
                                  className="bg-blue-600 hover:bg-blue-700 text-white"
                                  onClick={() => openCreateDialog(req)}
                                  disabled={actionLoading === req.id}
                                >
                                  <UserPlus className="h-4 w-4 mr-2" />
                                  Create Account
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => handleReject(req.id)}
                                  disabled={actionLoading === req.id}
                                >
                                  <XCircle className="h-4 w-4 mr-2" />
                                  Reject
                                </Button>
                              </div>
                            ) : (
                              <div>
                                {status === 'approved' ? (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-green-100 text-green-800 border border-green-300 opacity-80">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Approved
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-red-100 text-red-800 border border-red-300 opacity-80">
                                    <XCircle className="h-3.5 w-3.5" />
                                    Rejected
                                  </span>
                                )}
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Account Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Account</DialogTitle>
            <DialogDescription>
              Create an admin account for this estate request.
            </DialogDescription>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-4 py-2">
              <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Estate</span>
                  <span className="text-sm font-medium">{selectedRequest.estate_name}</span>
                </div>
                {selectedRequest.estate_address && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Address</span>
                    <span className="text-sm font-medium text-right max-w-[200px]">{selectedRequest.estate_address}</span>
                  </div>
                )}
                {selectedRequest.representative_name && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Representative</span>
                    <span className="text-sm font-medium">{selectedRequest.representative_name}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Email</span>
                  <span className="text-sm font-medium">{selectedRequest.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Phone</span>
                  <span className="text-sm font-medium">{selectedRequest.phone}</span>
                </div>
                {selectedRequest.whatsapp_number && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">WhatsApp</span>
                    <span className="text-sm font-medium">{selectedRequest.whatsapp_number}</span>
                  </div>
                )}
              </div>

              {dialogError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{dialogError}</AlertDescription>
                </Alert>
              )}

              {dialogSuccess && (
                <Alert>
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-700">{dialogSuccess}</AlertDescription>
                </Alert>
              )}

              {!dialogSuccess && (
                <div className="space-y-2">
                  <Label htmlFor="password">Set Password for User</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={!!actionLoading}
                  />
                </div>
              )}
            </div>
          )}

          {!dialogSuccess && (
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={!!actionLoading}>
                Cancel
              </Button>
              <Button onClick={handleCreateAccount} disabled={!!actionLoading || !password}>
                {actionLoading ? 'Creating...' : 'Create Account'}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  )
}

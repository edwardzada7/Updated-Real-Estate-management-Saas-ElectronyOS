'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
  RefreshCw,
  TrendingUp,
  Wallet,
  Shield,
  AlertTriangle,
  CheckCircle,
  Pause,
  Play,
  Loader2,
} from 'lucide-react'
import DashboardLayout from '@/components/dashboard-layout'

const FEATURE_LABELS = {
  visitor_codes_enabled: 'Visitors',
  service_charge_enabled: 'Charges',
  electricity_enabled: 'Electricity',
  marketplace_enabled: 'Marketplace',
  community_enabled: 'Community',
}

function formatNaira(amount) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(Number(amount || 0))
    .replace('NGN', '₦')
}

function formatDate(value) {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleDateString('en-NG', { year: 'numeric', month: 'short', day: '2-digit' })
  } catch {
    return '—'
  }
}

export default function SuperadminSubscriptionsPage() {
  const [rows, setRows] = useState([])
  const [revenue, setRevenue] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionLoading, setActionLoading] = useState(null)
  const [success, setSuccess] = useState('')

  const fetchAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [r1, r2] = await Promise.all([
        fetch('/api/superadmin/subscriptions', { cache: 'no-store' }),
        fetch('/api/superadmin/revenue', { cache: 'no-store' }),
      ])
      const d1 = await r1.json()
      const d2 = await r2.json()
      if (!r1.ok) setError(d1.error || 'Failed to load subscriptions')
      else setRows(d1.rows || [])
      if (r2.ok) setRevenue(d2)
    } catch (e) {
      setError('Failed to load data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  const handleToggleSub = async (estateId, action) => {
    setActionLoading(`sub-${estateId}`)
    setError('')
    setSuccess('')
    try {
      const res = await fetch('/api/superadmin/subscriptions/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estate_id: estateId, action }),
      })
      const body = await res.json()
      if (!res.ok) {
        setError(body.error || 'Action failed')
      } else {
        setSuccess(`Subscription ${action === 'suspend' ? 'suspended' : 'activated'}`)
        await fetchAll()
        setTimeout(() => setSuccess(''), 3000)
      }
    } catch (e) {
      setError('Unexpected error')
    } finally {
      setActionLoading(null)
    }
  }

  const handleFeatureToggle = async (estateId, feature, value) => {
    setActionLoading(`${estateId}-${feature}`)
    setError('')
    try {
      const res = await fetch('/api/superadmin/features', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estate_id: estateId, feature, value }),
      })
      const body = await res.json()
      if (!res.ok) {
        setError(body.error || 'Failed')
      } else {
        // Patch the local row's features inline so the UI stays snappy.
        setRows((prev) =>
          prev.map((r) =>
            r.estate.id === estateId
              ? { ...r, features: { ...(r.features || {}), [feature]: value } }
              : r
          )
        )
      }
    } catch (e) {
      setError('Unexpected error')
    } finally {
      setActionLoading(null)
    }
  }

  const statusBadge = (status) => {
    const cls = {
      active: 'bg-green-100 text-green-800 border-green-200',
      suspended: 'bg-red-100 text-red-800 border-red-200',
      cancelled: 'bg-gray-100 text-gray-800 border-gray-200',
      pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    }[status] || 'bg-gray-100 text-gray-800 border-gray-200'
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${cls}`}>
        {status ? status.charAt(0).toUpperCase() + status.slice(1) : 'None'}
      </span>
    )
  }

  return (
    <DashboardLayout role="superadmin" pageTitle="Estate Subscriptions & Wallets">
      <div className="space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {success && (
          <Alert>
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>{success}</AlertDescription>
          </Alert>
        )}

        {/* Revenue summary */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <TrendingUp className="h-4 w-4" />
                Total Paid (All Time)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{formatNaira(revenue?.total_paid_amount || 0)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{revenue?.payment_count || 0} payments</p>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <Shield className="h-4 w-4" />
                Platform Fees (1.5%)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-blue-700">{formatNaira(revenue?.total_platform_fees || 0)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Recorded earnings</p>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <Wallet className="h-4 w-4" />
                Estate Pending
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-yellow-700">{formatNaira(revenue?.total_estate_pending || 0)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Awaiting settlement</p>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <Wallet className="h-4 w-4" />
                Estate Available
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-green-700">{formatNaira(revenue?.total_estate_available || 0)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Ready for withdraw</p>
            </CardContent>
          </Card>
        </div>

        {/* Subscriptions table */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                All Estate Subscriptions
              </CardTitle>
              <CardDescription>Manage plans, suspend access, and override feature flags</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : rows.length === 0 ? (
              <p className="text-center py-12 text-sm text-muted-foreground">No estates found.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Estate</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Expires</TableHead>
                      <TableHead>Features</TableHead>
                      <TableHead>Wallet (Pending / Available)</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => {
                      const sub = row.subscription
                      const feats = row.features || {}
                      const w = row.wallet
                      const isActive = sub?.status === 'active'
                      return (
                        <TableRow key={row.estate.id}>
                          <TableCell>
                            <p className="font-medium">{row.estate.name}</p>
                            <p className="text-xs text-muted-foreground">{row.estate.address || '—'}</p>
                          </TableCell>
                          <TableCell>
                            {sub?.subscription_plans ? (
                              <div>
                                <p className="font-medium text-sm">{sub.subscription_plans.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {formatNaira(sub.subscription_plans.monthly_price)} / {sub.subscription_plans.slug}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground italic">No plan</span>
                            )}
                          </TableCell>
                          <TableCell>{statusBadge(sub?.status)}</TableCell>
                          <TableCell className="text-xs">{formatDate(sub?.expires_at)}</TableCell>
                          <TableCell>
                            <div className="space-y-1.5">
                              {Object.entries(FEATURE_LABELS).map(([key, label]) => (
                                <div key={key} className="flex items-center gap-2">
                                  <Switch
                                    checked={!!feats[key]}
                                    disabled={actionLoading === `${row.estate.id}-${key}`}
                                    onCheckedChange={(v) =>
                                      handleFeatureToggle(row.estate.id, key, v)
                                    }
                                  />
                                  <span className="text-xs">{label}</span>
                                </div>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className="text-xs">
                              <span className="text-yellow-700 font-medium">{formatNaira(w?.pending_balance || 0)}</span>
                              {' / '}
                              <span className="text-green-700 font-medium">{formatNaira(w?.available_balance || 0)}</span>
                            </p>
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              Earned: {formatNaira(w?.total_earned || 0)}
                            </p>
                          </TableCell>
                          <TableCell className="text-right">
                            {sub ? (
                              isActive ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleToggleSub(row.estate.id, 'suspend')}
                                  disabled={actionLoading === `sub-${row.estate.id}`}
                                >
                                  <Pause className="h-3.5 w-3.5 mr-1" />
                                  Suspend
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={() => handleToggleSub(row.estate.id, 'activate')}
                                  disabled={actionLoading === `sub-${row.estate.id}`}
                                >
                                  <Play className="h-3.5 w-3.5 mr-1" />
                                  Activate
                                </Button>
                              )
                            ) : (
                              <span className="text-xs text-muted-foreground italic">—</span>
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
    </DashboardLayout>
  )
}

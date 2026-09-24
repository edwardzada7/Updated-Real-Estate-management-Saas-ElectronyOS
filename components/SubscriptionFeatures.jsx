'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Sparkles,
  CheckCircle,
  AlertTriangle,
  Crown,
  ExternalLink,
  Settings as SettingsIcon,
  Wallet as WalletIcon,
  TrendingUp,
  Loader2,
} from 'lucide-react'
import { useIsMobileWrapper } from '@/lib/utils/isMobileWrapper'

const FEATURE_LABELS = {
  visitor_codes_enabled: 'Visitor Codes',
  service_charge_enabled: 'Service Charges',
  electricity_enabled: 'Electricity Vending',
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

// Subscriptions & Features card + wallet summary for the admin dashboard.
// Status info is always visible. Action buttons (Upgrade / Manage /
// Billing Portal) are hidden inside mobile wrappers.
export default function SubscriptionFeatures() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [walletData, setWalletData] = useState(null)
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [upgrading, setUpgrading] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const [togglingRenew, setTogglingRenew] = useState(false)
  const [billingPortalOpen, setBillingPortalOpen] = useState(false)
  const [settlementOpen, setSettlementOpen] = useState(false)
  const [settlementForm, setSettlementForm] = useState({ amount: '', bank_name: '', account_number: '', account_name: '', note: '' })
  const [settlementSubmitting, setSettlementSubmitting] = useState(false)
  const [settlementError, setSettlementError] = useState('')
  const [settlementSuccess, setSettlementSuccess] = useState('')

  const handleSubmitSettlement = async () => {
    setSettlementError('')
    setSettlementSuccess('')
    const amt = parseFloat(settlementForm.amount)
    if (!amt || amt <= 0) {
      setSettlementError('Please enter a valid amount')
      return
    }
    setSettlementSubmitting(true)
    try {
      const r = await fetch('/api/admin/settlement-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amt,
          bank_name: settlementForm.bank_name,
          account_number: settlementForm.account_number,
          account_name: settlementForm.account_name,
          note: settlementForm.note,
        }),
      })
      const b = await r.json()
      if (!r.ok) {
        setSettlementError(b.error || 'Failed to submit')
      } else {
        setSettlementSuccess(`Settlement request submitted (status: pending). We will process it shortly.`)
        setSettlementForm({ amount: '', bank_name: '', account_number: '', account_name: '', note: '' })
        setTimeout(() => { setSettlementOpen(false); setSettlementSuccess('') }, 2500)
      }
    } catch (e) {
      setSettlementError('Unexpected error')
    } finally {
      setSettlementSubmitting(false)
    }
  }

  const isMobileWrapper = useIsMobileWrapper()
  const showActions = isMobileWrapper === false // true only on confirmed web

  const loadAll = async () => {
    setLoading(true)
    try {
      const [subRes, wRes] = await Promise.all([
        fetch('/api/admin/subscription', { cache: 'no-store' }),
        fetch('/api/admin/wallet', { cache: 'no-store' }),
      ])
      if (subRes.ok) setData(await subRes.json())
      if (wRes.ok) setWalletData(await wRes.json())
    } catch (e) {
      console.error('[SubscriptionFeatures] load error:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const handleUpgrade = async () => {
    setActionError('')
    setActionSuccess('')
    if (!selectedPlanId) {
      setActionError('Please select a plan')
      return
    }
    setUpgrading(true)
    try {
      const res = await fetch('/api/admin/subscription/upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_id: selectedPlanId }),
      })
      const body = await res.json()
      if (!res.ok) {
        setActionError(body.error || 'Upgrade failed')
      } else {
        setActionSuccess('Subscription updated successfully')
        setUpgradeOpen(false)
        await loadAll()
        // Broadcast so other components (overview, sidebar, resident cards) refresh
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('subscription:updated'))
        }
        setTimeout(() => setActionSuccess(''), 3500)
      }
    } catch (e) {
      setActionError('Unexpected error')
    }
    setUpgrading(false)
  }

  const handleToggleRenew = async () => {
    setActionError('')
    setActionSuccess('')
    setTogglingRenew(true)
    try {
      const res = await fetch('/api/admin/subscription/toggle-renew', { method: 'POST' })
      const body = await res.json()
      if (!res.ok) {
        setActionError(body.error || 'Failed to update')
      } else {
        setActionSuccess(`Auto-renew ${body.subscription?.auto_renew ? 'enabled' : 'disabled'}`)
        await loadAll()
        setTimeout(() => setActionSuccess(''), 3500)
      }
    } catch (e) {
      setActionError('Unexpected error')
    }
    setTogglingRenew(false)
  }

  if (loading) {
    return (
      <Card className="rounded-2xl shadow-md card-hover border-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            Subscriptions & Features
          </CardTitle>
          <CardDescription>Loading subscription details...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-32 flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    )
  }

  const subscription = data?.subscription
  const plan = data?.plan
  const features = data?.features || {}
  const plans = data?.plans || []
  const wallet = walletData?.wallet

  const activeFeatures = Object.entries(FEATURE_LABELS)
    .filter(([key]) => features[key])
    .map(([, label]) => label)

  const statusBadge = (status) => {
    const cls = {
      active: 'bg-green-100 text-green-800 border-green-200',
      suspended: 'bg-red-100 text-red-800 border-red-200',
      cancelled: 'bg-gray-100 text-gray-800 border-gray-200',
      pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    }[status] || 'bg-gray-100 text-gray-800 border-gray-200'
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
        {status ? status.charAt(0).toUpperCase() + status.slice(1) : 'No subscription'}
      </span>
    )
  }

  return (
    <div className="grid gap-6 md:grid-cols-3">
      {/* Subscription card spans 2 columns on desktop */}
      <Card className="rounded-2xl shadow-md card-hover border-0 md:col-span-2">
        <CardHeader>
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" />
                Subscriptions & Features
              </CardTitle>
              <CardDescription>Your estate plan and enabled modules</CardDescription>
            </div>
            {statusBadge(subscription?.status)}
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {actionError && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{actionError}</AlertDescription>
            </Alert>
          )}
          {actionSuccess && (
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>{actionSuccess}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="p-3 rounded-lg bg-muted/40 border">
              <p className="text-xs text-muted-foreground">Current Plan</p>
              <p className="text-lg font-semibold flex items-center gap-2">
                <Crown className="h-4 w-4 text-amber-500" />
                {plan?.name || 'None'}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {plan?.description || 'No plan selected yet'}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-muted/40 border">
              <p className="text-xs text-muted-foreground">Monthly Cost</p>
              <p className="text-lg font-semibold">{plan ? formatNaira(plan.monthly_price) : '—'}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Billed {plan?.billing_cycle || 'monthly'}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-muted/40 border">
              <p className="text-xs text-muted-foreground">Started On</p>
              <p className="text-base font-medium">{formatDate(subscription?.started_at)}</p>
            </div>
            <div className="p-3 rounded-lg bg-muted/40 border">
              <p className="text-xs text-muted-foreground">Expires On</p>
              <p className="text-base font-medium">{formatDate(subscription?.expires_at)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Auto-renew: {subscription?.auto_renew ? 'On' : 'Off'}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs text-muted-foreground mb-2">Active Features</p>
            <div className="flex flex-wrap gap-2">
              {activeFeatures.length === 0 ? (
                <span className="text-sm text-muted-foreground italic">No features enabled. Upgrade a plan to unlock features.</span>
              ) : (
                activeFeatures.map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20"
                  >
                    <CheckCircle className="h-3 w-3" />
                    {label}
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Action buttons — web-only */}
          {showActions && (
            <div className="flex flex-wrap gap-2 pt-2 border-t">
              <Dialog open={upgradeOpen} onOpenChange={setUpgradeOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Crown className="h-4 w-4 mr-2" />
                    {subscription ? 'Upgrade Plan' : 'Choose Plan'}
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
                  <DialogHeader>
                    <DialogTitle>Choose a subscription plan</DialogTitle>
                    <DialogDescription>
                      Switching plans updates the active features for your estate instantly.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 overflow-y-auto pr-1 py-2" style={{ maxHeight: '60vh' }}>
                    {plans.map((p) => {
                      const selected = selectedPlanId === p.id
                      const isCurrent = subscription?.subscription_plan_id === p.id && subscription?.status === 'active'
                      const feats = Object.entries(FEATURE_LABELS)
                        .filter(([k]) => p[k])
                        .map(([, l]) => l)
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedPlanId(p.id)}
                          className={`w-full text-left p-4 rounded-lg border-2 transition ${
                            selected ? 'border-primary bg-primary/5' : 'border-transparent bg-muted/40 hover:border-primary/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3 flex-wrap">
                            <div>
                              <p className="font-semibold flex items-center gap-2">
                                {p.name}
                                {isCurrent && (
                                  <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-green-100 text-green-700">
                                    Current
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-muted-foreground">{p.description}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-lg">{formatNaira(p.monthly_price)}</p>
                              <p className="text-[10px] text-muted-foreground uppercase">per {p.billing_cycle}</p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {feats.length === 0 ? (
                              <span className="text-xs text-muted-foreground italic">No features</span>
                            ) : (
                              feats.map((f) => (
                                <span
                                  key={f}
                                  className="text-[11px] px-2 py-0.5 rounded-full bg-background border"
                                >
                                  {f}
                                </span>
                              ))
                            )}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setUpgradeOpen(false)} disabled={upgrading}>
                      Cancel
                    </Button>
                    <Button onClick={handleUpgrade} disabled={upgrading || !selectedPlanId}>
                      {upgrading ? (
                        <span className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Activating...
                        </span>
                      ) : (
                        'Activate Plan'
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {subscription && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleToggleRenew}
                  disabled={togglingRenew}
                >
                  <SettingsIcon className="h-4 w-4 mr-2" />
                  {subscription.auto_renew ? 'Disable Auto-Renew' : 'Enable Auto-Renew'}
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setBillingPortalOpen(true)}
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Open Billing Portal
              </Button>
            </div>
          )}

          {!showActions && isMobileWrapper === true && (
            <p className="text-xs text-muted-foreground italic border-t pt-3">
              Subscription changes are only available on the web dashboard.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Estate wallet card */}
      <Card className="rounded-2xl shadow-md card-hover border-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <WalletIcon className="h-5 w-5" />
            Estate Wallet
          </CardTitle>
          <CardDescription>Settlement tracker (1.5% platform fee)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="p-3 rounded-lg bg-green-50 border border-green-100">
            <p className="text-xs text-green-700 font-medium">Available Balance</p>
            <p className="text-2xl font-bold text-green-700">{formatNaira(wallet?.available_balance || 0)}</p>
            <p className="text-[10px] text-green-600/80 mt-0.5">Ready for settlement</p>
          </div>
          <div className="p-3 rounded-lg bg-yellow-50 border border-yellow-100">
            <p className="text-xs text-yellow-700 font-medium">Pending Balance</p>
            <p className="text-xl font-bold text-yellow-700">{formatNaira(wallet?.pending_balance || 0)}</p>
            <p className="text-[10px] text-yellow-600/80 mt-0.5">Awaiting approval</p>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase">Total Earned</p>
              <p className="text-sm font-semibold flex items-center gap-1">
                <TrendingUp className="h-3 w-3 text-green-600" />
                {formatNaira(wallet?.total_earned || 0)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase">Withdrawn</p>
              <p className="text-sm font-semibold">{formatNaira(wallet?.total_withdrawn || 0)}</p>
            </div>
          </div>
          {showActions && (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setSettlementOpen(true)}
            >
              Request Settlement
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Billing Portal coming-soon dialog */}
      <Dialog open={billingPortalOpen} onOpenChange={setBillingPortalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Billing portal coming soon</DialogTitle>
            <DialogDescription>
              A self-service billing portal where you can update payment methods,
              download invoices and manage your subscription will be available shortly.
            </DialogDescription>
          </DialogHeader>
          <div className="text-sm text-muted-foreground p-3 rounded-lg bg-muted/40 border">
            <p className="font-medium mb-1">In the meantime:</p>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Use the Upgrade Plan button to switch tiers instantly.</li>
              <li>Toggle Auto-Renew to control monthly billing.</li>
              <li>Contact support for payment method changes.</li>
            </ul>
          </div>
          <DialogFooter>
            <Button onClick={() => setBillingPortalOpen(false)}>Got it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Settlement Request dialog */}
      <Dialog open={settlementOpen} onOpenChange={(v) => { setSettlementOpen(v); if (!v) { setSettlementError(''); setSettlementSuccess('') } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Request Settlement</DialogTitle>
            <DialogDescription>
              Create a settlement request for your estate wallet. Our team will manually
              review and process the payout to your bank account.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {settlementError && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{settlementError}</AlertDescription>
              </Alert>
            )}
            {settlementSuccess && (
              <Alert>
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>{settlementSuccess}</AlertDescription>
              </Alert>
            )}
            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
              <div className="p-2 rounded bg-green-50 border border-green-100">
                <p>Available</p>
                <p className="text-base font-bold text-green-700">{formatNaira(wallet?.available_balance || 0)}</p>
              </div>
              <div className="p-2 rounded bg-yellow-50 border border-yellow-100">
                <p>Pending</p>
                <p className="text-base font-bold text-yellow-700">{formatNaira(wallet?.pending_balance || 0)}</p>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Amount (NGN) *</label>
              <input
                type="number"
                min="0"
                step="100"
                className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                value={settlementForm.amount}
                onChange={(e) => setSettlementForm(f => ({ ...f, amount: e.target.value }))}
                placeholder="0.00"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium">Bank Name</label>
                <input
                  className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                  value={settlementForm.bank_name}
                  onChange={(e) => setSettlementForm(f => ({ ...f, bank_name: e.target.value }))}
                  placeholder="e.g. GTBank"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Account No.</label>
                <input
                  className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                  value={settlementForm.account_number}
                  onChange={(e) => setSettlementForm(f => ({ ...f, account_number: e.target.value }))}
                  placeholder="0123456789"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Account Name</label>
              <input
                className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                value={settlementForm.account_name}
                onChange={(e) => setSettlementForm(f => ({ ...f, account_name: e.target.value }))}
                placeholder="As shown on your bank account"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Note (optional)</label>
              <textarea
                className="w-full px-3 py-2 rounded-md border bg-background text-sm"
                rows={2}
                value={settlementForm.note}
                onChange={(e) => setSettlementForm(f => ({ ...f, note: e.target.value }))}
                placeholder="Anything we should know"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettlementOpen(false)} disabled={settlementSubmitting}>Cancel</Button>
            <Button onClick={handleSubmitSettlement} disabled={settlementSubmitting || !settlementForm.amount}>
              {settlementSubmitting ? (
                <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Submitting...</span>
              ) : 'Submit Request'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

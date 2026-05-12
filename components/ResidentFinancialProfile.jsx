'use client'

import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Card, CardContent } from '@/components/ui/card'
import { Loader2, User, CreditCard, Zap, Banknote, AlertTriangle, CheckCircle, XCircle } from 'lucide-react'

const formatNaira = (amount) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(amount || 0)).replace('NGN', '₦')

const formatDate = (v) => {
  if (!v) return '—'
  try { return new Date(v).toLocaleString() } catch { return '—' }
}

export default function ResidentFinancialProfile({ residentId, open, onOpenChange }) {
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !residentId) return
    let cancelled = false
    setLoading(true)
    setError('')
    fetch(`/api/admin/residents/${residentId}/financial-profile`, { cache: 'no-store' })
      .then(async (r) => {
        const b = await r.json()
        if (cancelled) return
        if (!r.ok) setError(b.error || 'Failed to load profile')
        else setData(b)
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false))
    return () => { cancelled = true }
  }, [open, residentId])

  const resident = data?.resident
  const summary = data?.summary || {}
  const charges = data?.charges || []
  const payments = data?.payments || []
  const tokens = data?.electricity_tokens || []
  const billingPlan = data?.billing_plan

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Resident Financial Profile
          </DialogTitle>
          <DialogDescription>
            Complete payment history, billing plan, and electricity purchases
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex-1 flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <div className="flex-1 flex items-center justify-center py-10 text-red-600 text-sm">
            {error}
          </div>
        ) : data ? (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {/* Header info */}
            <div className="p-4 rounded-xl bg-muted/40 border">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">{resident?.full_name}</p>
                  <p className="text-sm text-muted-foreground">{resident?.email}</p>
                  {(resident?.house_number || resident?.street_name) && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Unit {resident?.house_number || '—'}{resident?.street_name ? `, ${resident.street_name}` : ''}
                    </p>
                  )}
                  {resident?.phone && (
                    <p className="text-xs text-muted-foreground">☎ {resident.phone}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-[11px] uppercase text-muted-foreground">Total Outstanding</p>
                  <p className="text-2xl font-bold text-red-600">{formatNaira(summary.total_outstanding)}</p>
                  {summary.overdue_amount > 0 && (
                    <p className="text-xs text-red-500 flex items-center justify-end gap-1">
                      <AlertTriangle className="h-3 w-3" /> Overdue: {formatNaira(summary.overdue_amount)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Summary grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card className="border-0 shadow-sm">
                <CardContent className="p-3">
                  <p className="text-[10px] uppercase text-muted-foreground">Total Paid</p>
                  <p className="text-base font-bold text-green-600">{formatNaira(summary.total_paid_lifetime)}</p>
                </CardContent>
              </Card>
              <Card className="border-0 shadow-sm">
                <CardContent className="p-3">
                  <p className="text-[10px] uppercase text-muted-foreground">Payments</p>
                  <p className="text-base font-bold">{summary.total_payments}</p>
                </CardContent>
              </Card>
              <Card className="border-0 shadow-sm">
                <CardContent className="p-3">
                  <p className="text-[10px] uppercase text-muted-foreground">Electricity Spent</p>
                  <p className="text-base font-bold">{formatNaira(summary.total_electricity_amount)}</p>
                </CardContent>
              </Card>
              <Card className="border-0 shadow-sm">
                <CardContent className="p-3">
                  <p className="text-[10px] uppercase text-muted-foreground">Charges</p>
                  <p className="text-base font-bold">{summary.charges_count}</p>
                </CardContent>
              </Card>
            </div>

            {/* Billing plan */}
            <div>
              <h4 className="text-sm font-semibold mb-2">Billing Plan</h4>
              <div className="p-3 rounded-lg border bg-muted/30">
                {billingPlan ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Title</p>
                      <p className="font-medium">{billingPlan.title || 'Service Charge'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Cycle</p>
                      <p className="font-medium capitalize">{billingPlan.billing_cycle || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Amount</p>
                      <p className="font-medium">{formatNaira(billingPlan.service_charge_amount)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-muted-foreground">Auto-charge</p>
                      <p className="font-medium">
                        {billingPlan.exempt_from_auto_charge ? (
                          <span className="text-yellow-700">Exempt</span>
                        ) : billingPlan.paused ? (
                          <span className="text-orange-600">Paused</span>
                        ) : billingPlan.auto_charge_enabled ? (
                          <span className="text-green-600">Enabled</span>
                        ) : (
                          <span className="text-gray-500">Disabled</span>
                        )}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No billing plan configured</p>
                )}
              </div>
            </div>

            {/* Charges table */}
            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                <CreditCard className="h-4 w-4" /> All Charges ({charges.length})
              </h4>
              <div className="rounded-lg border overflow-hidden">
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/60 sticky top-0">
                      <tr>
                        <th className="text-left p-2">Title</th>
                        <th className="text-right p-2">Amount</th>
                        <th className="text-left p-2">Status</th>
                        <th className="text-left p-2">Due</th>
                        <th className="text-left p-2">Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {charges.length === 0 ? (
                        <tr><td colSpan={5} className="p-3 text-center text-muted-foreground">No charges</td></tr>
                      ) : charges.map(c => {
                        const isCancelled = c.cancelled || c.status === 'cancelled'
                        const isPaid = c.status === 'paid'
                        return (
                          <tr key={c.id} className="border-t">
                            <td className="p-2">{c.title}{c.auto_generated && <span className="ml-1 text-[9px] uppercase font-bold text-blue-600">auto</span>}</td>
                            <td className="p-2 text-right font-medium">{formatNaira(c.amount)}</td>
                            <td className="p-2">
                              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${isPaid ? 'bg-green-100 text-green-700' : isCancelled ? 'bg-gray-200 text-gray-600' : 'bg-yellow-100 text-yellow-700'}`}>
                                {isCancelled ? 'cancelled' : c.status}
                              </span>
                            </td>
                            <td className="p-2">{c.due_date ? new Date(c.due_date).toLocaleDateString() : '—'}</td>
                            <td className="p-2">{new Date(c.created_at).toLocaleDateString()}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Payments table */}
            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                <Banknote className="h-4 w-4" /> Payment History ({payments.length})
              </h4>
              <div className="rounded-lg border overflow-hidden">
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/60 sticky top-0">
                      <tr>
                        <th className="text-left p-2">Date</th>
                        <th className="text-right p-2">Amount</th>
                        <th className="text-left p-2">Reference</th>
                        <th className="text-left p-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.length === 0 ? (
                        <tr><td colSpan={4} className="p-3 text-center text-muted-foreground">No payments yet</td></tr>
                      ) : payments.map(p => (
                        <tr key={p.id} className="border-t">
                          <td className="p-2">{formatDate(p.created_at)}</td>
                          <td className="p-2 text-right font-medium">{formatNaira(p.amount)}</td>
                          <td className="p-2 font-mono text-[10px]">{p.reference || '—'}</td>
                          <td className="p-2">
                            {p.status === 'success' ? (
                              <span className="inline-flex items-center gap-1 text-green-700"><CheckCircle className="h-3 w-3" />success</span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-gray-500"><XCircle className="h-3 w-3" />{p.status}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Electricity tokens */}
            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                <Zap className="h-4 w-4" /> Electricity Purchases ({tokens.length})
              </h4>
              <div className="rounded-lg border overflow-hidden">
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/60 sticky top-0">
                      <tr>
                        <th className="text-left p-2">Date</th>
                        <th className="text-right p-2">Amount</th>
                        <th className="text-right p-2">Units</th>
                        <th className="text-left p-2">Token</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tokens.length === 0 ? (
                        <tr><td colSpan={4} className="p-3 text-center text-muted-foreground">No electricity purchases</td></tr>
                      ) : tokens.map(t => (
                        <tr key={t.id} className="border-t">
                          <td className="p-2">{formatDate(t.created_at)}</td>
                          <td className="p-2 text-right font-medium">{formatNaira(t.amount)}</td>
                          <td className="p-2 text-right">{Number(t.units).toFixed(2)}</td>
                          <td className="p-2 font-mono text-[10px]">{t.token}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

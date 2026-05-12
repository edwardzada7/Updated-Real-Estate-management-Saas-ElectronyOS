'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { CheckCircle, AlertTriangle, Loader2, Repeat, Save, Calendar } from 'lucide-react'

const CYCLES = [
  { v: 'monthly', label: 'Monthly' },
  { v: 'quarterly', label: 'Quarterly (3 months)' },
  { v: 'biannual', label: 'Bi-Annual (6 months)' },
  { v: 'yearly', label: 'Yearly (12 months)' },
]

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

// Auto-charge configuration UI (structure only — no cron, no background jobs).
// Per-resident: cycle, amount, exempt from auto-charge, paused.
export default function AutoBillingSettings({ disabled = false }) {
  const [loading, setLoading] = useState(true)
  const [residents, setResidents] = useState([])
  const [savingId, setSavingId] = useState(null)
  const [edits, setEdits] = useState({}) // residentId -> partial overrides
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/billing-plans', { cache: 'no-store' })
      if (res.ok) {
        const body = await res.json()
        setResidents(body.residents || [])
      } else {
        const body = await res.json().catch(() => ({}))
        setError(body.error || 'Failed to load billing plans')
      }
    } catch (e) {
      setError('Unexpected error loading billing plans')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const setEdit = (rid, patch) =>
    setEdits((prev) => ({ ...prev, [rid]: { ...(prev[rid] || {}), ...patch } }))

  const valueFor = (resident, field, fallback) => {
    const e = edits[resident.id] || {}
    if (field in e) return e[field]
    if (resident.billing_plan && field in resident.billing_plan) return resident.billing_plan[field]
    return fallback
  }

  const handleSave = async (resident) => {
    setError('')
    setSuccess('')
    setSavingId(resident.id)
    const payload = {
      user_id: resident.id,
      billing_cycle: valueFor(resident, 'billing_cycle', 'monthly'),
      service_charge_amount: Number(valueFor(resident, 'service_charge_amount', 0)) || 0,
      auto_charge_enabled: !!valueFor(resident, 'auto_charge_enabled', true),
      exempt_from_auto_charge: !!valueFor(resident, 'exempt_from_auto_charge', false),
      paused: !!valueFor(resident, 'paused', false),
      title: valueFor(resident, 'title', 'Service Charge'),
    }
    try {
      const res = await fetch('/api/admin/billing-plans', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = await res.json()
      if (!res.ok) {
        setError(body.error || 'Failed to save')
      } else {
        setSuccess(`Updated billing plan for ${resident.full_name}`)
        // refresh local row
        setResidents((rs) =>
          rs.map((r) => (r.id === resident.id ? { ...r, billing_plan: body.plan } : r))
        )
        setEdits((prev) => {
          const next = { ...prev }
          delete next[resident.id]
          return next
        })
        setTimeout(() => setSuccess(''), 3000)
      }
    } catch (e) {
      setError('Unexpected error')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <Card className="rounded-2xl shadow-md card-hover border-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Repeat className="h-5 w-5" />
          Auto-Charge Settings
        </CardTitle>
        <CardDescription>
          Configure per-resident billing cycle, amount and exemptions. Automatic
          generation will run on a schedule in a future release.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {disabled && (
          <Alert className="mb-4 border-yellow-300 bg-yellow-50">
            <AlertTriangle className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              Service Charges module is currently disabled by your plan. Existing
              settings are still visible. Upgrade to start generating charges.
            </AlertDescription>
          </Alert>
        )}
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {success && (
          <Alert className="mb-4">
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>{success}</AlertDescription>
          </Alert>
        )}
        {loading ? (
          <div className="py-8 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : residents.length === 0 ? (
          <p className="text-center text-muted-foreground py-6 text-sm">
            No residents in this estate yet.
          </p>
        ) : (
          <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
            {residents.map((r) => {
              const plan = r.billing_plan
              const dirty = !!edits[r.id]
              return (
                <div key={r.id} className="p-4 rounded-lg border bg-muted/30">
                  <div className="flex items-start justify-between flex-wrap gap-2 mb-3">
                    <div>
                      <p className="font-medium">{r.full_name}</p>
                      <p className="text-xs text-muted-foreground">{r.email}</p>
                      {r.house_number && (
                        <p className="text-xs text-muted-foreground mt-0.5">Unit {r.house_number}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {plan?.next_charge_date && (
                        <span className="text-[11px] flex items-center gap-1 text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          Next: {new Date(plan.next_charge_date).toLocaleDateString()}
                        </span>
                      )}
                      {plan?.paused && (
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-orange-100 text-orange-700">
                          Paused
                        </span>
                      )}
                      {plan?.exempt_from_auto_charge && (
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-gray-200 text-gray-700">
                          Exempt
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Billing Cycle</Label>
                      <Select
                        value={valueFor(r, 'billing_cycle', 'monthly')}
                        onValueChange={(v) => setEdit(r.id, { billing_cycle: v })}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {CYCLES.map((c) => (
                            <SelectItem key={c.v} value={c.v}>{c.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Amount (₦)</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₦</span>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          className="pl-8"
                          value={valueFor(r, 'service_charge_amount', '') ?? ''}
                          onChange={(e) => setEdit(r.id, { service_charge_amount: e.target.value })}
                          placeholder="0.00"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 mt-3">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={!!valueFor(r, 'auto_charge_enabled', true)}
                        onCheckedChange={(v) => setEdit(r.id, { auto_charge_enabled: v })}
                      />
                      <Label className="text-xs cursor-pointer">Auto-charge enabled</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={!!valueFor(r, 'paused', false)}
                        onCheckedChange={(v) => setEdit(r.id, { paused: v })}
                      />
                      <Label className="text-xs cursor-pointer">Pause billing</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={!!valueFor(r, 'exempt_from_auto_charge', false)}
                        onCheckedChange={(v) => setEdit(r.id, { exempt_from_auto_charge: v })}
                      />
                      <Label className="text-xs cursor-pointer">Exempt this resident</Label>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      {plan ? `Current: ${formatNaira(plan.service_charge_amount)} / ${plan.billing_cycle}` : 'No plan saved yet'}
                    </p>
                    <Button
                      size="sm"
                      onClick={() => handleSave(r)}
                      disabled={savingId === r.id || !dirty}
                    >
                      {savingId === r.id ? (
                        <span className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Saving...
                        </span>
                      ) : (
                        <span className="flex items-center gap-2">
                          <Save className="h-4 w-4" />
                          Save
                        </span>
                      )}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

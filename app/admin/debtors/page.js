'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  TrendingDown,
  Search,
  Download,
  Eye,
  RefreshCw,
  Loader2,
  Phone,
  Mail,
  Home,
  AlertTriangle,
} from 'lucide-react'
import ResidentFinancialProfile from '@/components/ResidentFinancialProfile'

const formatNaira = (a) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0, maximumFractionDigits: 0 })
    .format(Number(a || 0)).replace('NGN', '₦')

const statusBadge = (s) => {
  const cls = {
    overdue: 'bg-red-100 text-red-700 border-red-200',
    grace: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    current: 'bg-green-100 text-green-700 border-green-200',
  }[s] || 'bg-gray-100 text-gray-700 border-gray-200'
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}>{s}</span>
}

export default function AdminDebtorsPage() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({ rows: [], summary: {} })
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [error, setError] = useState('')
  const [openId, setOpenId] = useState(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const qs = new URLSearchParams()
      if (search.trim()) qs.set('search', search.trim())
      if (statusFilter !== 'all') qs.set('status', statusFilter)
      const r = await fetch(`/api/admin/debtors?${qs.toString()}`, { cache: 'no-store' })
      const b = await r.json()
      if (!r.ok) setError(b.error || 'Failed to load')
      else setData(b)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])
  // debounce search
  useEffect(() => {
    const t = setTimeout(() => load(), 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter])

  const handleExportCsv = () => {
    const qs = new URLSearchParams()
    if (search.trim()) qs.set('search', search.trim())
    if (statusFilter !== 'all') qs.set('status', statusFilter)
    window.open(`/api/admin/export/debtors?${qs.toString()}`, '_blank')
  }

  const rows = data?.rows || []
  const summary = data?.summary || {}

  return (
    <main className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <TrendingDown className="h-6 w-6" /> Debtors Report
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Residents with outstanding payments (cancelled charges excluded)
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button size="sm" onClick={handleExportCsv} disabled={rows.length === 0}>
            <Download className="h-4 w-4 mr-2" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Summary chips */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <SummaryChip label="Debtors" value={summary.total_debtors ?? 0} />
        <SummaryChip label="Total Outstanding" value={formatNaira(summary.total_outstanding)} accent="red" />
        <SummaryChip label="Overdue" value={summary.overdue_count ?? 0} accent="orange" />
        <SummaryChip label="In Grace" value={summary.grace_count ?? 0} accent="yellow" />
      </div>

      {/* Filters */}
      <Card className="rounded-2xl shadow-sm border-0">
        <CardHeader>
          <CardTitle>Filters</CardTitle>
          <CardDescription>Search by name / email / phone / house number</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search resident..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="grace">In Grace</SelectItem>
                <SelectItem value="current">Current</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Error */}
      {error && (
        <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      {/* Table */}
      <Card className="rounded-2xl shadow-sm border-0">
        <CardContent className="p-0">
          {loading ? (
            <div className="py-20 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : rows.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground">
              <TrendingDown className="h-10 w-10 mx-auto opacity-30 mb-2" />
              <p className="font-medium">No debtors found</p>
              <p className="text-xs mt-1">All residents are up-to-date or no charges exist yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 sticky top-0">
                  <tr>
                    <th className="text-left p-3">Resident</th>
                    <th className="text-left p-3">House</th>
                    <th className="text-left p-3">Contact</th>
                    <th className="text-right p-3">Outstanding</th>
                    <th className="text-left p-3">Last Payment</th>
                    <th className="text-left p-3">Billing Plan</th>
                    <th className="text-left p-3">Status</th>
                    <th className="text-right p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.user_id} className="border-t hover:bg-muted/30">
                      <td className="p-3">
                        <p className="font-medium">{r.full_name || '—'}</p>
                        <p className="text-xs text-muted-foreground">{r.email}</p>
                      </td>
                      <td className="p-3 text-xs">
                        {r.house_number ? (
                          <span className="inline-flex items-center gap-1">
                            <Home className="h-3 w-3" />
                            {r.house_number}{r.street_name ? `, ${r.street_name}` : ''}
                          </span>
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="p-3 text-xs">
                        {r.phone ? (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" /> {r.phone}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Mail className="h-3 w-3" /> {r.email}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <p className="font-bold text-red-600">{formatNaira(r.outstanding_amount)}</p>
                        <p className="text-[10px] text-muted-foreground">{r.charges_count} pending</p>
                      </td>
                      <td className="p-3 text-xs">
                        {r.last_payment_date ? new Date(r.last_payment_date).toLocaleDateString() : <span className="text-muted-foreground">Never</span>}
                      </td>
                      <td className="p-3 text-xs">
                        {r.billing_plan ? (
                          <span className="capitalize">{r.billing_plan.billing_cycle || 'monthly'}</span>
                        ) : <span className="text-muted-foreground">No plan</span>}
                      </td>
                      <td className="p-3">{statusBadge(r.status)}</td>
                      <td className="p-3 text-right">
                        <Button size="sm" variant="ghost" onClick={() => setOpenId(r.user_id)}>
                          <Eye className="h-4 w-4 mr-1" /> View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <ResidentFinancialProfile
        residentId={openId}
        open={!!openId}
        onOpenChange={(v) => { if (!v) setOpenId(null) }}
      />
    </main>
  )
}

function SummaryChip({ label, value, accent = 'gray' }) {
  const cls = {
    red: 'bg-red-50 text-red-700 border-red-100',
    orange: 'bg-orange-50 text-orange-700 border-orange-100',
    yellow: 'bg-yellow-50 text-yellow-700 border-yellow-100',
    gray: 'bg-muted/40 text-foreground border',
  }[accent] || 'bg-muted/40 text-foreground border'
  return (
    <div className={`p-3 rounded-xl ${cls}`}>
      <p className="text-[10px] uppercase font-medium">{label}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  )
}

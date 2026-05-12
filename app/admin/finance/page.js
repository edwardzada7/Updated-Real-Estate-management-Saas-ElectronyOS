'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  TrendingUp,
  TrendingDown,
  Users,
  Percent,
  Zap,
  CreditCard,
  Wallet,
  DollarSign,
  Download,
  RefreshCw,
  BarChart3,
  Loader2,
} from 'lucide-react'

const formatNaira = (amount) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(amount || 0)).replace('NGN', '₦')

export default function AdminFinancePage() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const router = useRouter()

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const r = await fetch('/api/admin/financial-insights', { cache: 'no-store' })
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

  const m = data?.metrics || {}

  return (
    <main className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="h-6 w-6" /> Financial Analytics
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time financial overview for your estate
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button size="sm" onClick={() => router.push('/admin/reports')}>
            <Download className="h-4 w-4 mr-2" /> Reports
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm">{error}</div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* Top metrics: 4 cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <InsightCard
              title="Total Outstanding Debt"
              value={formatNaira(m.total_outstanding)}
              subtitle={`${data?.counts?.pending_count || 0} pending charges`}
              icon={TrendingDown}
              accent="red"
            />
            <InsightCard
              title="Total Paid This Month"
              value={formatNaira(m.total_paid_this_month)}
              subtitle="This calendar month"
              icon={TrendingUp}
              accent="green"
            />
            <InsightCard
              title="Residents Owing"
              value={m.total_residents_owing ?? 0}
              subtitle="With pending charges"
              icon={Users}
              accent="orange"
            />
            <InsightCard
              title="Collection Rate"
              value={`${m.collection_rate ?? 0}%`}
              subtitle="Paid vs total charged"
              icon={Percent}
              accent="blue"
            />
          </div>

          {/* Revenue metrics */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <InsightCard
              title="Electricity Revenue"
              value={formatNaira(m.electricity_revenue)}
              subtitle="Total tokens sold"
              icon={Zap}
              accent="yellow"
            />
            <InsightCard
              title="Service Charge Revenue"
              value={formatNaira(m.service_charge_revenue)}
              subtitle="All-time paid"
              icon={CreditCard}
              accent="indigo"
            />
            <InsightCard
              title="Pending Settlement"
              value={formatNaira(m.pending_settlement)}
              subtitle="Awaiting payout"
              icon={Wallet}
              accent="amber"
            />
            <InsightCard
              title="Available Balance"
              value={formatNaira(m.available_balance)}
              subtitle="Ready to withdraw"
              icon={DollarSign}
              accent="emerald"
            />
          </div>

          {/* Wallet totals row */}
          <Card className="rounded-2xl shadow-sm border-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Wallet className="h-5 w-5" /> Wallet Lifetime</CardTitle>
              <CardDescription>Cumulative wallet earnings & withdrawals (1.5% platform fee)</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="p-3 rounded-lg bg-green-50 border border-green-100">
                  <p className="text-xs text-green-700">Total Earned</p>
                  <p className="text-xl font-bold text-green-700">{formatNaira(m.total_earned)}</p>
                </div>
                <div className="p-3 rounded-lg bg-blue-50 border border-blue-100">
                  <p className="text-xs text-blue-700">Total Withdrawn</p>
                  <p className="text-xl font-bold text-blue-700">{formatNaira(m.total_withdrawn)}</p>
                </div>
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-100">
                  <p className="text-xs text-amber-700">Currently Pending</p>
                  <p className="text-xl font-bold text-amber-700">{formatNaira(m.pending_settlement)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick links */}
          <div className="grid gap-4 md:grid-cols-2">
            <ActionTile
              title="Debtors Report"
              description="View residents with outstanding payments, filter by status, export to CSV"
              icon={TrendingDown}
              onClick={() => router.push('/admin/debtors')}
            />
            <ActionTile
              title="Reports & Exports"
              description="Download CSV reports for debtors, payments, and settlements"
              icon={Download}
              onClick={() => router.push('/admin/reports')}
            />
          </div>
        </>
      )}
    </main>
  )
}

function InsightCard({ title, value, subtitle, icon: Icon, accent = 'gray' }) {
  const accentMap = {
    red: 'border-l-red-500 text-red-600',
    green: 'border-l-green-500 text-green-600',
    orange: 'border-l-orange-500 text-orange-600',
    blue: 'border-l-blue-500 text-blue-600',
    yellow: 'border-l-yellow-500 text-yellow-600',
    indigo: 'border-l-indigo-500 text-indigo-600',
    amber: 'border-l-amber-500 text-amber-600',
    emerald: 'border-l-emerald-500 text-emerald-600',
    gray: 'border-l-gray-400 text-gray-700',
  }
  const cls = accentMap[accent] || accentMap.gray
  return (
    <Card className={`rounded-2xl shadow-sm border-0 border-l-4 ${cls.split(' ')[0]}`}>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
          <Icon className={`h-4 w-4 ${cls.split(' ')[1]}`} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-bold ${cls.split(' ')[1]}`}>{value}</div>
        <p className="text-[11px] text-muted-foreground mt-1">{subtitle}</p>
      </CardContent>
    </Card>
  )
}

function ActionTile({ title, description, icon: Icon, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left p-5 rounded-2xl border bg-white shadow-sm hover:shadow-md hover:border-primary/40 transition"
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="font-semibold">{title}</p>
          <p className="text-sm text-muted-foreground mt-0.5">{description}</p>
        </div>
      </div>
    </button>
  )
}

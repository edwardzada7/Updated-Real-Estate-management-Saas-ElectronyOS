'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import NotificationBell from '@/components/NotificationBell'
import {
  TrendingDown,
  TrendingUp,
  CreditCard,
  Wallet,
  Users,
  Sparkles,
  ScrollText,
  Download,
  BarChart3,
  Settings,
  AlertTriangle,
  Activity,
  RefreshCw,
  Plus,
  ArrowRight,
} from 'lucide-react'

const formatNaira = (a) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0, maximumFractionDigits: 0 })
    .format(Number(a || 0)).replace('NGN', '₦')

export default function AdminDashboardOverview() {
  const router = useRouter()
  const supabase = createClient()
  const [profile, setProfile] = useState(null)
  const [estateName, setEstateName] = useState('')
  const [loading, setLoading] = useState(true)
  const [insights, setInsights] = useState(null)
  const [debtorsSummary, setDebtorsSummary] = useState(null)
  const [recentCharges, setRecentCharges] = useState([])
  const [recentPayments, setRecentPayments] = useState([])
  const [subData, setSubData] = useState(null)

  const loadAll = async () => {
    setLoading(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      const { data: p } = await supabase
        .from('profiles')
        .select('id, full_name, role, estate_id')
        .eq('id', user.id)
        .single()
      if (!p || p.role !== 'admin') { router.push('/login'); return }
      setProfile(p)

      if (p.estate_id) {
        const { data: estate } = await supabase
          .from('estates')
          .select('name')
          .eq('id', p.estate_id)
          .single()
        setEstateName(estate?.name || '')
      }

      // Parallel data loads (all best-effort)
      const [insightsRes, debtorsRes, chargesRes, paymentsRes, subRes] = await Promise.all([
        fetch('/api/admin/financial-insights', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null),
        fetch('/api/admin/debtors?include_zero=0', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null),
        supabase.from('charges').select('id, title, amount, status, cancelled, created_at, user_id').eq('estate_id', p.estate_id).order('created_at', { ascending: false }).limit(5),
        supabase.from('payments').select('id, amount, status, created_at, user_id').eq('estate_id', p.estate_id).eq('status', 'success').order('created_at', { ascending: false }).limit(5),
        fetch('/api/admin/subscription', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null),
      ])

      setInsights(insightsRes)
      setDebtorsSummary(debtorsRes?.summary || null)
      setRecentCharges(chargesRes?.data || [])
      setRecentPayments(paymentsRes?.data || [])
      setSubData(subRes)
    } catch (e) {
      console.error('[admin overview] load error:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
    // Refresh when subscription changes elsewhere
    const h = () => loadAll()
    window.addEventListener('subscription:updated', h)
    return () => window.removeEventListener('subscription:updated', h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const m = insights?.metrics || {}
  const pendingCount = insights?.counts?.pending_count || 0
  const sub = subData?.subscription
  const plan = subData?.plan

  return (
    <main className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold">Welcome back{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {estateName && <span className="font-medium">{estateName} — </span>}
            Lightweight overview. Drill into dedicated pages for management.
          </p>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <NotificationBell />
          <Button variant="outline" size="sm" onClick={loadAll} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Alerts */}
      {sub && sub.status !== 'active' && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Your subscription is <strong>{sub.status}</strong>. <a className="underline" href="/admin/subscription">Manage subscription</a>
          </AlertDescription>
        </Alert>
      )}
      {!sub && !loading && (
        <Alert>
          <Sparkles className="h-4 w-4" />
          <AlertDescription>
            No active plan yet. <a className="underline" href="/admin/subscription">Choose a plan</a> to unlock features.
          </AlertDescription>
        </Alert>
      )}
      {(debtorsSummary?.overdue_count ?? 0) > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <strong>{debtorsSummary.overdue_count}</strong> resident{debtorsSummary.overdue_count > 1 ? 's' : ''} past grace period. <a className="underline" href="/admin/debtors?status=overdue">View debtors</a>
          </AlertDescription>
        </Alert>
      )}

      {/* Top 4 KPI cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Wallet Available"
          value={formatNaira(m.available_balance)}
          subtitle="Ready to settle"
          icon={Wallet}
          accent="emerald"
          onClick={() => router.push('/admin/subscription')}
        />
        <KpiCard
          title="Outstanding Debt"
          value={formatNaira(m.total_outstanding)}
          subtitle={`${m.total_residents_owing || 0} residents owing`}
          icon={TrendingDown}
          accent="red"
          onClick={() => router.push('/admin/debtors')}
        />
        <KpiCard
          title="Paid This Month"
          value={formatNaira(m.total_paid_this_month)}
          subtitle={`Collection rate ${m.collection_rate || 0}%`}
          icon={TrendingUp}
          accent="green"
          onClick={() => router.push('/admin/finance')}
        />
        <KpiCard
          title="Pending Charges"
          value={pendingCount}
          subtitle="Unpaid, not cancelled"
          icon={CreditCard}
          accent="amber"
          onClick={() => router.push('/admin/debtors')}
        />
      </div>

      {/* Recent activity + Quick actions */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent activity — left 2 cols */}
        <Card className="rounded-2xl shadow-sm border-0 lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" /> Recent Activity
            </CardTitle>
            <CardDescription>Latest charges & payments</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-[11px] uppercase font-medium text-muted-foreground mb-2">Latest Charges</p>
              {recentCharges.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No charges yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {recentCharges.map(c => {
                    const cancelled = c.cancelled || c.status === 'cancelled'
                    return (
                      <li key={c.id} className="flex items-center justify-between gap-2 text-sm py-1 border-b last:border-0">
                        <span className="truncate">{c.title || 'Charge'} {cancelled && <span className="ml-1 text-[10px] uppercase font-bold text-gray-500">cancelled</span>}</span>
                        <span className="flex items-center gap-3 shrink-0">
                          <span className="font-medium">{formatNaira(c.amount)}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${c.status === 'paid' ? 'bg-green-100 text-green-700' : cancelled ? 'bg-gray-200 text-gray-600' : 'bg-yellow-100 text-yellow-700'}`}>
                            {cancelled ? 'cancelled' : c.status}
                          </span>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <div>
              <p className="text-[11px] uppercase font-medium text-muted-foreground mb-2">Latest Payments</p>
              {recentPayments.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No successful payments yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {recentPayments.map(p => (
                    <li key={p.id} className="flex items-center justify-between gap-2 text-sm py-1 border-b last:border-0">
                      <span className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleString()}</span>
                      <span className="font-medium text-green-700">{formatNaira(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Quick actions — right 1 col */}
        <Card className="rounded-2xl shadow-sm border-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5" /> Quick Actions
            </CardTitle>
            <CardDescription>{plan?.name ? `Plan: ${plan.name}` : 'No plan'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <QuickAction icon={BarChart3} label="Financial Analytics" onClick={() => router.push('/admin/finance')} />
            <QuickAction icon={TrendingDown} label="Debtors Report" onClick={() => router.push('/admin/debtors')} />
            <QuickAction icon={Sparkles} label="Subscription & Wallet" onClick={() => router.push('/admin/subscription')} />
            <QuickAction icon={ScrollText} label="Estate Terms" onClick={() => router.push('/admin/terms')} />
            <QuickAction icon={Download} label="Reports & Exports" onClick={() => router.push('/admin/reports')} />
            <QuickAction icon={Users} label="Users & Charges (Manage)" onClick={() => router.push('/admin/manage')} />
            <QuickAction icon={Settings} label="Estate Settings" onClick={() => router.push('/admin/manage#settings')} />
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

function KpiCard({ title, value, subtitle, icon: Icon, accent, onClick }) {
  const map = {
    red: 'border-l-red-500 text-red-600',
    green: 'border-l-green-500 text-green-600',
    amber: 'border-l-amber-500 text-amber-600',
    emerald: 'border-l-emerald-500 text-emerald-600',
  }
  const cls = map[accent] || 'border-l-gray-400 text-gray-700'
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left bg-white rounded-2xl shadow-sm border-0 border-l-4 ${cls.split(' ')[0]} hover:shadow-md transition group`}
    >
      <div className="p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <Icon className={`h-4 w-4 ${cls.split(' ')[1]}`} />
        </div>
        <p className={`text-2xl font-bold mt-1 ${cls.split(' ')[1]}`}>{value}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{subtitle}</p>
      </div>
    </button>
  )
}

function QuickAction({ icon: Icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border bg-muted/30 hover:bg-muted/60 transition text-sm"
    >
      <span className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-muted-foreground" />
        {label}
      </span>
      <ArrowRight className="h-3 w-3 text-muted-foreground" />
    </button>
  )
}

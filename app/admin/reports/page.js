'use client'

export const dynamic = 'force-dynamic'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Download, FileText, Users, TrendingDown, CreditCard } from 'lucide-react'

export default function AdminReportsPage() {
  const exports = [
    {
      title: 'Debtors Report',
      description: 'All residents with outstanding payments, filtered by current status',
      icon: TrendingDown,
      href: '/api/admin/export/debtors',
      filename: 'debtors',
    },
    {
      title: 'Charges Report',
      description: 'Full list of charges (title, amount, status, due dates)',
      icon: CreditCard,
      href: '/api/admin/export',
      filename: 'charges',
    },
  ]

  return (
    <main className="p-6 space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Download className="h-6 w-6" /> Reports & Exports
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Download CSV reports for your estate. All exports include estate name, generated date,
          and applied filters.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {exports.map(e => {
          const Icon = e.icon
          return (
            <Card key={e.href} className="rounded-2xl shadow-sm border-0">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Icon className="h-5 w-5" />
                  {e.title}
                </CardTitle>
                <CardDescription>{e.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={() => window.open(e.href, '_blank')} className="w-full">
                  <Download className="h-4 w-4 mr-2" /> Download CSV
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Card className="rounded-2xl shadow-sm border-0">
        <CardHeader>
          <CardTitle>Need a custom report?</CardTitle>
          <CardDescription>More export formats (PDF) and report types (payment history, electricity revenue, monthly collections, settlement history) are coming soon.</CardDescription>
        </CardHeader>
      </Card>
    </main>
  )
}

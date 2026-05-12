'use client'

export const dynamic = 'force-dynamic'

import SubscriptionFeatures from '@/components/SubscriptionFeatures'
import AutoBillingSettings from '@/components/AutoBillingSettings'
import { Sparkles } from 'lucide-react'

export default function AdminSubscriptionPage() {
  return (
    <main className="p-6 space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Sparkles className="h-6 w-6" /> Subscription & Billing
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your estate's subscription plan, auto-renew, wallet, and per-resident billing
        </p>
      </div>

      <SubscriptionFeatures />

      <div>
        <AutoBillingSettings />
      </div>
    </main>
  )
}

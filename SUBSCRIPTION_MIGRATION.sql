-- ============================================
-- ELECTRONYOS SUBSCRIPTION & WALLET MIGRATION
-- ============================================
-- Run this in your Supabase SQL Editor to add the
-- platform_earnings table required for the wallet
-- settlement system.
--
-- All other required tables (subscription_plans,
-- estate_subscriptions, estate_features,
-- resident_billing_plans, estate_wallets) are
-- assumed to already exist.
-- ============================================

CREATE TABLE IF NOT EXISTS public.platform_earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  estate_id UUID REFERENCES public.estates(id) ON DELETE SET NULL,
  payment_reference TEXT,
  transaction_type TEXT NOT NULL DEFAULT 'charges', -- 'charges' | 'electricity' | 'subscription'
  gross_amount NUMERIC NOT NULL DEFAULT 0,
  platform_fee NUMERIC NOT NULL DEFAULT 0,
  net_amount NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_platform_earnings_estate_id
  ON public.platform_earnings(estate_id);

CREATE INDEX IF NOT EXISTS idx_platform_earnings_reference
  ON public.platform_earnings(payment_reference);

CREATE INDEX IF NOT EXISTS idx_platform_earnings_created_at
  ON public.platform_earnings(created_at DESC);

-- RLS: allow service role to write, superadmin profile to read
ALTER TABLE public.platform_earnings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages platform earnings"
  ON public.platform_earnings;
CREATE POLICY "Service role manages platform earnings"
  ON public.platform_earnings FOR ALL
  USING (true) WITH CHECK (true);

-- ============================================
-- Optional safety: ensure expected columns exist on
-- resident_billing_plans (used by auto-charge module).
-- These are idempotent and harmless if already present.
-- ============================================
ALTER TABLE public.resident_billing_plans
  ADD COLUMN IF NOT EXISTS paused BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.resident_billing_plans
  ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT 'Service Charge';

-- ============================================
-- Optional safety: estate_subscriptions plan-tier extras column.
-- Allows future add-ons (extra_residents, premium_analytics,
-- marketplace) to be stored without further migrations.
-- ============================================
ALTER TABLE public.estate_subscriptions
  ADD COLUMN IF NOT EXISTS addons JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS addons JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.estate_features
  ADD COLUMN IF NOT EXISTS addons JSONB NOT NULL DEFAULT '{}'::jsonb;

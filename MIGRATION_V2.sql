-- ============================================
-- ELECTRONYOS — MIGRATION V2
-- Versioned Terms + Settlement Requests
-- ============================================
-- Run in Supabase SQL editor. Idempotent.
-- ============================================

-- 1. Versioned estate terms ===============================
CREATE TABLE IF NOT EXISTS public.estate_terms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  estate_id UUID NOT NULL REFERENCES public.estates(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL DEFAULT 'Estate Rules & Terms',
  content TEXT NOT NULL DEFAULT '',
  require_acceptance BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(estate_id, version)
);

CREATE INDEX IF NOT EXISTS idx_estate_terms_estate_id ON public.estate_terms(estate_id);
CREATE INDEX IF NOT EXISTS idx_estate_terms_version
  ON public.estate_terms(estate_id, version DESC);

ALTER TABLE public.estate_terms ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role manages estate_terms" ON public.estate_terms;
CREATE POLICY "Service role manages estate_terms"
  ON public.estate_terms FOR ALL USING (true) WITH CHECK (true);

-- 2. Resident terms acceptance audit log ===============================
CREATE TABLE IF NOT EXISTS public.resident_terms_acceptance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  estate_id UUID NOT NULL REFERENCES public.estates(id) ON DELETE CASCADE,
  terms_id UUID REFERENCES public.estate_terms(id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1,
  accepted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ip_address TEXT,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_terms_acc_user ON public.resident_terms_acceptance(user_id);
CREATE INDEX IF NOT EXISTS idx_terms_acc_estate ON public.resident_terms_acceptance(estate_id);
CREATE INDEX IF NOT EXISTS idx_terms_acc_user_estate
  ON public.resident_terms_acceptance(user_id, estate_id, version DESC);

ALTER TABLE public.resident_terms_acceptance ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role manages terms_acceptance" ON public.resident_terms_acceptance;
CREATE POLICY "Service role manages terms_acceptance"
  ON public.resident_terms_acceptance FOR ALL USING (true) WITH CHECK (true);

-- 3. Settlement requests (estate wallet → bank transfer) =================
CREATE TABLE IF NOT EXISTS public.settlement_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  estate_id UUID NOT NULL REFERENCES public.estates(id) ON DELETE CASCADE,
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  amount NUMERIC NOT NULL,
  bank_name TEXT,
  account_number TEXT,
  account_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected | paid
  note TEXT,
  processed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_settlement_estate ON public.settlement_requests(estate_id);
CREATE INDEX IF NOT EXISTS idx_settlement_status ON public.settlement_requests(status);
CREATE INDEX IF NOT EXISTS idx_settlement_created
  ON public.settlement_requests(created_at DESC);

ALTER TABLE public.settlement_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role manages settlement_requests" ON public.settlement_requests;
CREATE POLICY "Service role manages settlement_requests"
  ON public.settlement_requests FOR ALL USING (true) WITH CHECK (true);

-- 4. Backfill: copy estate.rules into estate_terms v1 for estates that
-- have rules but no terms version yet. Safe — no overwrite.
INSERT INTO public.estate_terms (estate_id, version, title, content, require_acceptance)
SELECT
  e.id,
  1,
  'Estate Rules & Terms',
  COALESCE(e.rules, ''),
  TRUE
FROM public.estates e
WHERE e.rules IS NOT NULL
  AND TRIM(e.rules) <> ''
  AND NOT EXISTS (
    SELECT 1 FROM public.estate_terms et WHERE et.estate_id = e.id
  );

-- 5. Ensure helpful columns on profiles for terms tracking
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS terms_accepted BOOLEAN DEFAULT FALSE;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS terms_accepted_version INTEGER;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_terms_seen TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS street_name TEXT;

-- 6. Ensure estates.rules_updated_at exists (legacy compatibility)
ALTER TABLE public.estates
  ADD COLUMN IF NOT EXISTS rules_updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- ============================================
-- MIGRATION V2 COMPLETE
-- ============================================

-- ============================================
-- ELECTRICITY TOKENS TABLE - QUICK FIX
-- ============================================
-- Run this SQL in your Supabase SQL Editor if electricity
-- token generation is failing
-- ============================================

-- Drop existing table if schema is wrong (CAUTION: This will delete existing tokens)
-- DROP TABLE IF EXISTS public.electricity_tokens CASCADE;

-- Create electricity_tokens table with correct schema
CREATE TABLE IF NOT EXISTS public.electricity_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  estate_id UUID NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  units NUMERIC(10,2) NOT NULL,
  token TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.electricity_tokens ENABLE ROW LEVEL SECURITY;

-- Allow users to view their own tokens
CREATE POLICY IF NOT EXISTS "Users can view own electricity tokens"
  ON public.electricity_tokens FOR SELECT
  USING (auth.uid() = user_id);

-- Allow inserts (for payment processing)
-- This policy allows the service role to insert tokens
CREATE POLICY IF NOT EXISTS "Allow insert for all authenticated"
  ON public.electricity_tokens FOR INSERT
  WITH CHECK (true);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_electricity_tokens_user_id 
  ON public.electricity_tokens(user_id);

CREATE INDEX IF NOT EXISTS idx_electricity_tokens_estate_id 
  ON public.electricity_tokens(estate_id);

CREATE INDEX IF NOT EXISTS idx_electricity_tokens_created_at 
  ON public.electricity_tokens(created_at DESC);

-- ============================================
-- VERIFICATION
-- ============================================
-- Run this to verify the table was created correctly
SELECT 
  column_name, 
  data_type, 
  is_nullable
FROM information_schema.columns
WHERE table_name = 'electricity_tokens'
  AND table_schema = 'public'
ORDER BY ordinal_position;

-- Expected output:
-- id         | uuid                        | NO
-- user_id    | uuid                        | NO
-- estate_id  | uuid                        | NO
-- amount     | numeric                     | NO
-- units      | numeric                     | NO
-- token      | text                        | NO
-- created_at | timestamp with time zone    | YES

-- ============================================
-- TEST INSERT
-- ============================================
-- You can test the table by running this (replace with actual IDs):
-- INSERT INTO public.electricity_tokens (user_id, estate_id, amount, units, token)
-- VALUES (
--   'your-user-id-here',
--   'your-estate-id-here',
--   5000.00,
--   50.00,
--   '123456789012'
-- );

-- Then check:
-- SELECT * FROM public.electricity_tokens ORDER BY created_at DESC LIMIT 1;

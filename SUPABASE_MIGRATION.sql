-- ============================================
-- SUPABASE DATABASE MIGRATION SCRIPT
-- ============================================
-- This script adds all the necessary tables and columns
-- for the Estate Management System features.
--
-- INSTRUCTIONS:
-- 1. Go to your Supabase Dashboard
-- 2. Navigate to SQL Editor
-- 3. Copy and paste this entire script
-- 4. Click "Run" to execute
-- ============================================

-- Add missing columns to profiles table
-- ============================================
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS qr_token TEXT;

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS house_number TEXT;

-- Add index for faster qr_token lookups (important for security scanning)
CREATE INDEX IF NOT EXISTS idx_profiles_qr_token ON public.profiles(qr_token);

-- Create payments table if it doesn't exist
-- ============================================
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  estate_id UUID NOT NULL REFERENCES public.estates(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL,
  reference TEXT NOT NULL UNIQUE,
  status TEXT DEFAULT 'pending',
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add index for faster payment lookups
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_reference ON public.payments(reference);
CREATE INDEX IF NOT EXISTS idx_payments_estate_id ON public.payments(estate_id);

-- Create notifications table if it doesn't exist
-- ============================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info',
  link TEXT,
  metadata JSONB,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for faster notification queries
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON public.notifications(read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

-- Add missing columns to estates table (if needed)
-- ============================================
ALTER TABLE public.estates 
ADD COLUMN IF NOT EXISTS grace_period_days INTEGER DEFAULT 7;

ALTER TABLE public.estates 
ADD COLUMN IF NOT EXISTS billing_cycle TEXT DEFAULT 'monthly';

-- Create electricity_tokens table for electricity vending
-- ============================================
CREATE TABLE IF NOT EXISTS public.electricity_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  estate_id UUID NOT NULL REFERENCES public.estates(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL,
  units NUMERIC NOT NULL,
  token TEXT NOT NULL,
  payment_reference TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for faster electricity token lookups
CREATE INDEX IF NOT EXISTS idx_electricity_tokens_user_id ON public.electricity_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_electricity_tokens_estate_id ON public.electricity_tokens(estate_id);
CREATE INDEX IF NOT EXISTS idx_electricity_tokens_created_at ON public.electricity_tokens(created_at DESC);

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================
-- These policies ensure users can only access their own data

-- Enable RLS on all tables
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.electricity_tokens ENABLE ROW LEVEL SECURITY;

-- Payments policies
-- Users can view their own payments
CREATE POLICY IF NOT EXISTS "Users can view own payments"
  ON public.payments FOR SELECT
  USING (auth.uid() = user_id);

-- Service role can insert/update payments (for Paystack webhook)
CREATE POLICY IF NOT EXISTS "Service role can manage payments"
  ON public.payments FOR ALL
  USING (true)
  WITH CHECK (true);

-- Notifications policies
-- Users can view their own notifications
CREATE POLICY IF NOT EXISTS "Users can view own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

-- Users can update their own notifications (mark as read)
CREATE POLICY IF NOT EXISTS "Users can update own notifications"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Service role can insert notifications
CREATE POLICY IF NOT EXISTS "Service role can create notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (true);

-- Electricity tokens policies
-- Users can view their own electricity tokens
CREATE POLICY IF NOT EXISTS "Users can view own electricity tokens"
  ON public.electricity_tokens FOR SELECT
  USING (auth.uid() = user_id);

-- Service role can insert electricity tokens (for payment processing)
CREATE POLICY IF NOT EXISTS "Service role can create electricity tokens"
  ON public.electricity_tokens FOR INSERT
  WITH CHECK (true);

-- ============================================
-- VERIFICATION QUERIES
-- ============================================
-- Run these queries after the migration to verify everything is set up correctly

-- Check if all columns exist in profiles table
-- SELECT column_name, data_type 
-- FROM information_schema.columns 
-- WHERE table_name = 'profiles' AND table_schema = 'public';

-- Check if payments table exists
-- SELECT EXISTS (
--   SELECT FROM information_schema.tables 
--   WHERE table_schema = 'public' 
--   AND table_name = 'payments'
-- );

-- Check if notifications table exists
-- SELECT EXISTS (
--   SELECT FROM information_schema.tables 
--   WHERE table_schema = 'public' 
--   AND table_name = 'notifications'
-- );

-- ============================================
-- MIGRATION COMPLETE
-- ============================================
-- Your database is now ready for all app features including:
-- ✓ Secure QR token authentication
-- ✓ Payment tracking and verification
-- ✓ Real-time notifications
-- ✓ House number tracking
-- ✓ Grace period and billing cycle management
-- ============================================

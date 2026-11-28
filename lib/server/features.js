// Server-side helpers to load subscription / feature / wallet data
// for an estate, with safe defaults when no rows exist yet.
//
// IMPORTANT: feature gating must NEVER break access to historical data.
// These helpers expose flags that the frontend uses to gate CREATION,
// not viewing of past records.

import { createAdminClient } from '@/lib/supabase/admin'

export const DEFAULT_FEATURES = {
  visitor_codes_enabled: false,
  service_charge_enabled: false,
  electricity_enabled: false,
  marketplace_enabled: false,
  community_enabled: false,
  addons: {}, // future add-ons: { extra_residents, premium_analytics, marketplace, ... }
}

// Plan slug -> default feature mapping.
// Falls back to whatever flags the subscription_plans row itself contains.
export function featuresFromPlan(plan) {
  if (!plan) return { ...DEFAULT_FEATURES }
  return {
    visitor_codes_enabled: !!plan.visitor_codes_enabled,
    service_charge_enabled: !!plan.service_charge_enabled,
    electricity_enabled: !!plan.electricity_enabled,
    marketplace_enabled: !!plan.marketplace_enabled,
    community_enabled: !!plan.community_enabled,
    addons: plan.addons || {},
  }
}

// Get (or lazily create) the estate_features row for an estate.
export async function getOrCreateEstateFeatures(supabase, estateId) {
  if (!estateId) return { ...DEFAULT_FEATURES }

  const { data: existing } = await supabase
    .from('estate_features')
    .select('*')
    .eq('estate_id', estateId)
    .maybeSingle()

  if (existing) return existing

  const { data: inserted, error } = await supabase
    .from('estate_features')
    .insert({ estate_id: estateId, ...DEFAULT_FEATURES })
    .select()
    .single()

  if (error) {
    console.warn('[features] Failed to create estate_features row:', error.message)
    return { estate_id: estateId, ...DEFAULT_FEATURES }
  }
  return inserted
}

// Get (or lazily create) the estate_wallets row for an estate.
export async function getOrCreateEstateWallet(supabase, estateId) {
  if (!estateId) return null
  const { data: existing } = await supabase
    .from('estate_wallets')
    .select('*')
    .eq('estate_id', estateId)
    .maybeSingle()
  if (existing) return existing
  const { data: inserted, error } = await supabase
    .from('estate_wallets')
    .insert({
      estate_id: estateId,
      available_balance: 0,
      pending_balance: 0,
      total_earned: 0,
      total_withdrawn: 0,
    })
    .select()
    .single()
  if (error) {
    console.warn('[wallet] Failed to create estate_wallets row:', error.message)
    return null
  }
  return inserted
}

// Apply feature flags derived from a plan to the estate_features table.
// Used right after a subscription change.
export async function syncFeaturesToPlan(supabase, estateId, plan) {
  if (!estateId || !plan) return null
  const desired = featuresFromPlan(plan)
  // ensure row exists
  await getOrCreateEstateFeatures(supabase, estateId)
  const { data, error } = await supabase
    .from('estate_features')
    .update(desired)
    .eq('estate_id', estateId)
    .select()
    .single()
  if (error) {
    console.warn('[features] sync failed:', error.message)
    return null
  }
  return data
}

// Convenience: load admin's profile + estate context from a server supabase client.
// Returns { user, profile, estateId } or throws.
export async function requireAdminContext(supabase) {
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return { error: 'Unauthorized', status: 401 }
  }
  const { data: profile, error: pErr } = await supabase
    .from('profiles')
    .select('id, role, estate_id, email, full_name')
    .eq('id', user.id)
    .single()
  if (pErr || !profile) return { error: 'Profile not found', status: 403 }
  if (profile.role !== 'admin') return { error: 'Admin access required', status: 403 }
  if (!profile.estate_id) return { error: 'No estate assigned', status: 400 }
  return { user, profile, estateId: profile.estate_id }
}

// Any signed-in user that has a profile. Returns { user, profile, estateId }
// (estateId may be null) or { error, status }.
export async function requireUserContext(supabase) {
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return { error: 'Unauthorized', status: 401 }
  const { data: profile, error: pErr } = await supabase
    .from('profiles')
    .select('id, role, estate_id, email, full_name')
    .eq('id', user.id)
    .single()
  if (pErr || !profile) return { error: 'Profile not found', status: 403 }
  return { user, profile, estateId: profile.estate_id || null }
}

export async function requireSuperadminContext(supabase) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized', status: 401 }
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, email, full_name')
    .eq('id', user.id)
    .single()
  if (!profile || profile.role !== 'superadmin') {
    return { error: 'Superadmin access required', status: 403 }
  }
  return { user, profile }
}

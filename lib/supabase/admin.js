import { createClient } from '@supabase/supabase-js'

// Server-side admin client using service_role key — bypasses RLS
// Only use this in server-side API routes, never expose to the client
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    console.warn(
      '[ElectronyOS] Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Admin client will not function.'
    )
    throw new Error('Missing Supabase admin credentials. Cannot proceed with admin operation.')
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

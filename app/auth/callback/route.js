import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      // Get the authenticated user
      const { data: { user } } = await supabase.auth.getUser()

      if (user) {
        // Fetch profile to determine redirect
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single()

        const forwardedHost = request.headers.get('x-forwarded-host')
        const baseUrl = forwardedHost
          ? `https://${forwardedHost}`
          : origin

        // No profile found — sign out and redirect to login with error
        if (profileError || !profile || !profile.role) {
          await supabase.auth.signOut()
          return NextResponse.redirect(`${baseUrl}/login?error=no-profile`)
        }

        // Redirect based on role
        let redirectPath = next
        switch (profile.role) {
          case 'admin':
            redirectPath = '/admin/dashboard'
            break
          case 'security':
            redirectPath = '/security/scan'
            break
          case 'resident':
            redirectPath = '/resident/dashboard'
            break
          case 'superadmin':
            redirectPath = '/superadmin/requests'
            break
          default:
            await supabase.auth.signOut()
            return NextResponse.redirect(`${baseUrl}/login?error=invalid-role`)
        }

        return NextResponse.redirect(`${baseUrl}${redirectPath}`)
      }
    }
  }

  // Auth failed — redirect to login with error
  const forwardedHost = request.headers.get('x-forwarded-host')
  const baseUrl = forwardedHost
    ? `https://${forwardedHost}`
    : origin

  return NextResponse.redirect(`${baseUrl}/login?error=auth-code-error`)
}

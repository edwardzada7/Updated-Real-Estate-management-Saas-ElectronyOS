import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

export async function middleware(request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  // If env vars missing, skip auth checks entirely (build safety)
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.next()
  }

  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname

  // Protected routes
  const protectedRoutes = ['/resident', '/admin', '/security']
  const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route))

  // If not logged in and trying to access protected route, redirect to login
  if (!user && isProtectedRoute) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // If logged in and on login/register page or root, redirect based on role
  if (user && (pathname === '/login' || pathname.startsWith('/register') || pathname === '/')) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    // If no profile exists, sign out and show error — do NOT fallback to any role
    if (profileError || !profile || !profile.role) {
      await supabase.auth.signOut()
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'no-profile')
      return NextResponse.redirect(url)
    }

    const url = request.nextUrl.clone()
    switch (profile.role) {
      case 'admin':
        url.pathname = '/admin/dashboard'
        break
      case 'security':
        url.pathname = '/security/scan'
        break
      case 'resident':
        url.pathname = '/resident/dashboard'
        break
      default:
        // Unknown role — sign out, show error
        await supabase.auth.signOut()
        url.pathname = '/login'
        url.searchParams.set('error', 'invalid-role')
        return NextResponse.redirect(url)
    }

    return NextResponse.redirect(url)
  }

  // Role-based access control for protected routes
  if (user && isProtectedRoute) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    // No profile found — sign out and redirect to login with error
    if (profileError || !profile || !profile.role) {
      await supabase.auth.signOut()
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'no-profile')
      return NextResponse.redirect(url)
    }

    const role = profile.role

    // Check if user has access to the route
    if (pathname.startsWith('/admin') && role !== 'admin') {
      const url = request.nextUrl.clone()
      url.pathname = role === 'security' ? '/security/scan' : '/resident/dashboard'
      return NextResponse.redirect(url)
    }

    if (pathname.startsWith('/security') && role !== 'security' && role !== 'admin') {
      const url = request.nextUrl.clone()
      url.pathname = '/resident/dashboard'
      return NextResponse.redirect(url)
    }

    if (pathname.startsWith('/resident') && role !== 'resident' && role !== 'admin') {
      const url = request.nextUrl.clone()
      url.pathname = role === 'security' ? '/security/scan' : '/admin/dashboard'
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

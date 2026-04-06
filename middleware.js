import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

export async function middleware(request) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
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

  // If logged in and on login/register page, redirect based on role
  if (user && (pathname === '/login' || pathname === '/register' || pathname === '/')) {
    // Get user role from profiles table
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    const role = profile?.role || 'resident'
    const url = request.nextUrl.clone()

    switch (role) {
      case 'admin':
        url.pathname = '/admin/dashboard'
        break
      case 'security':
        url.pathname = '/security/scan'
        break
      default:
        url.pathname = '/resident/dashboard'
    }

    return NextResponse.redirect(url)
  }

  // Role-based access control
  if (user && isProtectedRoute) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    const role = profile?.role || 'resident'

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

import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

// Where each role lands after login, and where it is sent when it strays into
// an area it may not use. Every known role MUST have an entry here, otherwise
// a role without a home can bounce between areas forever.
const ROLE_HOME = {
  admin: '/admin/dashboard',
  security: '/security/scan',
  resident: '/resident/dashboard',
  superadmin: '/superadmin/requests',
}

// Which roles may enter each protected area of the app.
const AREA_ROLES = {
  '/superadmin': ['superadmin'],
  '/admin': ['admin'],
  '/security': ['security', 'admin'],
  '/resident': ['resident', 'admin'],
}

// Match on a path-segment boundary so '/administrator' is not treated as '/admin'.
function areaFor(pathname) {
  return (
    Object.keys(AREA_ROLES).find(
      (area) => pathname === area || pathname.startsWith(area + '/')
    ) || null
  )
}

export async function middleware(request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  const pathname = request.nextUrl.pathname
  const area = areaFor(pathname)
  const isProtectedRoute = area !== null

  // If env vars are missing we cannot check auth. Public pages still load, but
  // never fail open on a protected area.
  if (!supabaseUrl || !supabaseAnonKey) {
    if (isProtectedRoute) {
      return new NextResponse('Service temporarily unavailable', { status: 503 })
    }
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

  // If not logged in and trying to access protected route, redirect to login
  if (!user && isProtectedRoute) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  const isAuthEntryPage =
    pathname === '/login' || pathname.startsWith('/register') || pathname === '/'

  // Only look up the profile when a decision depends on it.
  if (user && (isAuthEntryPage || isProtectedRoute)) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    // No profile — sign out and show error. Do NOT fall back to any role.
    if (profileError || !profile || !profile.role) {
      await supabase.auth.signOut()
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'no-profile')
      return NextResponse.redirect(url)
    }

    const role = profile.role
    const home = ROLE_HOME[role]

    // Unknown role — sign out, show error
    if (!home) {
      await supabase.auth.signOut()
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'invalid-role')
      return NextResponse.redirect(url)
    }

    // Logged in and on login/register/root: send to the role's home.
    if (isAuthEntryPage) {
      const url = request.nextUrl.clone()
      url.pathname = home
      return NextResponse.redirect(url)
    }

    // Role-based access control for protected areas.
    if (isProtectedRoute && !AREA_ROLES[area].includes(role)) {
      const url = request.nextUrl.clone()
      url.pathname = home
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

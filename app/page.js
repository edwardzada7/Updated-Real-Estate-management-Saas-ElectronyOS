'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export const dynamic = 'force-dynamic'

export default function Home() {
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        // User is logged in, get their role
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single()

        const role = profile?.role || 'resident'
        
        switch (role) {
          case 'admin':
            router.push('/admin/dashboard')
            break
          case 'security':
            router.push('/security/scan')
            break
          case 'superadmin':
            router.push('/superadmin/requests')
            break
          default:
            router.push('/resident/dashboard')
        }
      } else {
        // User not logged in, redirect to login
        router.push('/login')
      }
    }

    checkUser()
  }, [router, supabase])

  return (
    <div className="min-h-screen flex items-center justify-center auth-bg">
      <div className="text-center animate-slide-up">
        <div className="relative mx-auto mb-4">
          <div className="absolute inset-0 bg-cyan-400/30 blur-xl rounded-full" />
          <div className="relative animate-spin rounded-full h-12 w-12 border-2 border-cyan-400 border-t-transparent mx-auto" />
        </div>
        <p className="text-gray-400 font-medium">Loading ElectronyOS...</p>
      </div>
    </div>
  )
}

'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import DashboardSidebar from '@/components/dashboard-sidebar'

export default function ResidentLayout({ children }) {
  const [userName, setUserName] = useState('')
  const [estateName, setEstateName] = useState('')
  const supabase = createClient()

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, estate_id')
          .eq('id', user.id)
          .single()
        if (profile) {
          setUserName(profile.full_name || user.email)
          if (profile.estate_id) {
            const { data: estate } = await supabase
              .from('estates')
              .select('name')
              .eq('id', profile.estate_id)
              .single()
            if (estate) setEstateName(estate.name)
          }
        }
      }
    }
    loadProfile()
  }, [supabase])

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardSidebar role="resident" userName={userName} estateName={estateName} />
      <div className="lg:pl-60 pt-14 lg:pt-0 min-h-screen">
        {children}
      </div>
    </div>
  )
}

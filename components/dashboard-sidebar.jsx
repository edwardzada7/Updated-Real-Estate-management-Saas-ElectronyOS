'use client'

import { useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Logo from '@/components/logo'
import { Button } from '@/components/ui/button'
import {
  LayoutDashboard,
  Users,
  Settings,
  Shield,
  LogOut,
  Menu,
  X,
  ScanLine,
  Home,
  FileText,
  Zap,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  BarChart3,
  TrendingDown,
  ScrollText,
  Download,
} from 'lucide-react'

const roleMenus = {
  superadmin: [
    { label: 'Requests', href: '/superadmin/requests', icon: FileText },
    { label: 'Subscriptions', href: '/superadmin/subscriptions', icon: Sparkles },
  ],
  admin: [
    { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Finance', href: '/admin/finance', icon: BarChart3 },
    { label: 'Debtors', href: '/admin/debtors', icon: TrendingDown },
    { label: 'Subscription', href: '/admin/subscription', icon: Sparkles },
    { label: 'Estate Terms', href: '/admin/terms', icon: ScrollText },
    { label: 'Reports', href: '/admin/reports', icon: Download },
    { label: 'Manage', href: '/admin/manage', icon: Settings },
  ],
  resident: [
    { label: 'Dashboard', href: '/resident/dashboard', icon: Home },
  ],
  security: [
    { label: 'Gate Scanner', href: '/security/scan', icon: ScanLine },
  ],
}

export default function DashboardSidebar({ role = 'admin', userName = '', estateName = '' }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  const menuItems = roleMenus[role] || roleMenus.admin

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const NavContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={`flex items-center px-4 h-16 border-b border-gray-800/50 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        {collapsed ? (
          <div className="relative">
            <div className="absolute inset-0 bg-cyan-400/30 blur-lg rounded-full" />
            <div className="relative bg-gradient-to-br from-indigo-600 to-cyan-400 p-1.5 rounded-lg">
              <Zap className="h-5 w-5 text-white fill-white" />
            </div>
          </div>
        ) : (
          <Logo size="sm" showTagline={true} />
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:flex items-center justify-center w-6 h-6 rounded-md hover:bg-gray-800 text-gray-400 hover:text-white transition-colors"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Menu Items */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {menuItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
          const Icon = item.icon
          return (
            <button
              key={item.href}
              onClick={() => { router.push(item.href); setMobileOpen(false) }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-indigo-600/20 to-cyan-400/10 text-white border border-indigo-500/30'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800/60'
              } ${collapsed ? 'justify-center' : ''}`}
              title={collapsed ? item.label : undefined}
            >
              <Icon className={`h-5 w-5 flex-shrink-0 ${isActive ? 'text-cyan-400' : ''}`} />
              {!collapsed && <span>{item.label}</span>}
            </button>
          )
        })}
      </nav>

      {/* User Info + Logout */}
      <div className="border-t border-gray-800/50 p-4">
        {!collapsed && userName && (
          <div className="mb-3">
            <p className="text-sm font-medium text-white truncate">{userName}</p>
            {estateName && <p className="text-xs text-gray-400 truncate">{estateName}</p>}
          </div>
        )}
        <button
          onClick={handleLogout}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200 ${collapsed ? 'justify-center' : ''}`}
          title={collapsed ? 'Logout' : undefined}
        >
          <LogOut className="h-5 w-5 flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 h-14 bg-gray-950 border-b border-gray-800/50 flex items-center justify-between px-4">
        <Logo size="sm" />
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Sidebar */}
      <div className={`lg:hidden fixed top-0 left-0 z-50 h-full w-64 bg-gray-950 transform transition-transform duration-300 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <NavContent />
      </div>

      {/* Desktop Sidebar */}
      <div className={`hidden lg:flex flex-col fixed top-0 left-0 h-full bg-gray-950 border-r border-gray-800/50 z-30 transition-all duration-300 ${collapsed ? 'w-[68px]' : 'w-60'}`}>
        <NavContent />
      </div>
    </>
  )
}

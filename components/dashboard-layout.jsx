'use client'

import DashboardSidebar from '@/components/dashboard-sidebar'

export default function DashboardLayout({ children, role = 'admin', userName = '', estateName = '', pageTitle = '' }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardSidebar role={role} userName={userName} estateName={estateName} />

      {/* Main Content */}
      <div className="lg:pl-60 pt-14 lg:pt-0 min-h-screen">
        {/* Top Bar */}
        {pageTitle && (
          <div className="sticky top-0 z-20 bg-white/80 backdrop-blur-md border-b border-gray-200">
            <div className="px-6 py-4">
              <h1 className="text-xl font-bold text-gray-900">{pageTitle}</h1>
            </div>
          </div>
        )}

        {/* Page Content */}
        <div className="p-6">
          {children}
        </div>
      </div>
    </div>
  )
}

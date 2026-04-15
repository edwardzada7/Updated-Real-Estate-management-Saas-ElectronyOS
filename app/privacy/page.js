import Link from 'next/link'
import Logo from '@/components/logo'

export const metadata = {
  title: 'Privacy Policy — ElectronyOS',
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto px-4 py-12">
        {/* Header */}
        <div className="flex items-center justify-between mb-10">
          <Link href="/login">
            <Logo size="default" />
          </Link>
          <Link
            href="/login"
            className="text-sm text-indigo-600 hover:text-indigo-700 font-medium hover:underline"
          >
            Back to Login
          </Link>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 md:p-12">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Privacy Policy</h1>
          <p className="text-sm text-gray-400 mb-8">Last updated: July 2025</p>

          <div className="prose prose-gray max-w-none space-y-6 text-gray-600 leading-relaxed">
            <section>
              <h2 className="text-lg font-semibold text-gray-900 mt-0">1. Information We Collect</h2>
              <p>We collect the following types of information:</p>
              <ul className="list-disc pl-6 space-y-1">
                <li><strong>Account Information:</strong> Name, email address, phone number, and role within your estate</li>
                <li><strong>Estate Data:</strong> Estate name, address, and configuration settings</li>
                <li><strong>Usage Data:</strong> Visitor access codes, payment history, and electricity purchase records</li>
                <li><strong>Device Data:</strong> QR code scans and device identifiers used for security verification</li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">2. How We Use Your Information</h2>
              <p>Your information is used to:</p>
              <ul className="list-disc pl-6 space-y-1">
                <li>Provide and maintain the ElectronyOS platform</li>
                <li>Process payments and manage billing</li>
                <li>Enable visitor access management</li>
                <li>Facilitate communication between estate management and residents</li>
                <li>Ensure estate security through access verification</li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">3. Data Sharing</h2>
              <p>
                We do not sell your personal information. Your data may be shared with:
              </p>
              <ul className="list-disc pl-6 space-y-1">
                <li>Your estate administrator (for management purposes)</li>
                <li>Payment processors (for transaction processing)</li>
                <li>Security personnel (limited access verification data)</li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">4. Data Security</h2>
              <p>
                We implement industry-standard security measures to protect your data,
                including encryption, secure authentication, and role-based access controls.
                However, no method of electronic transmission is 100% secure.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">5. Data Retention</h2>
              <p>
                We retain your personal data for as long as your account is active or as
                needed to provide services. You may request deletion of your account by
                contacting your estate administrator.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">6. Your Rights</h2>
              <p>You have the right to:</p>
              <ul className="list-disc pl-6 space-y-1">
                <li>Access your personal data</li>
                <li>Request correction of inaccurate data</li>
                <li>Request deletion of your account</li>
                <li>Object to processing of your data</li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">7. Cookies</h2>
              <p>
                ElectronyOS uses essential cookies for authentication and session management.
                These are necessary for the platform to function and cannot be disabled.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">8. Changes to This Policy</h2>
              <p>
                We may update this Privacy Policy from time to time. We will notify you
                of any changes by updating the &ldquo;Last updated&rdquo; date at the top of this page.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">9. Contact</h2>
              <p>
                For questions about this Privacy Policy, please contact your estate
                administrator or reach out through the platform.
              </p>
            </section>
          </div>
        </div>

        <div className="text-center mt-8 text-sm text-gray-400">
          <Link href="/terms" className="hover:text-indigo-500 hover:underline">
            Terms of Service
          </Link>
          <span className="mx-2">·</span>
          <Link href="/login" className="hover:text-indigo-500 hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  )
}

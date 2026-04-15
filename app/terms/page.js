import Link from 'next/link'
import Logo from '@/components/logo'

export const metadata = {
  title: 'Terms of Service — ElectronyOS',
}

export default function TermsPage() {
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
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Terms of Service</h1>
          <p className="text-sm text-gray-400 mb-8">Last updated: July 2025</p>

          <div className="prose prose-gray max-w-none space-y-6 text-gray-600 leading-relaxed">
            <section>
              <h2 className="text-lg font-semibold text-gray-900 mt-0">1. Acceptance of Terms</h2>
              <p>
                By accessing or using ElectronyOS, you agree to be bound by these Terms of Service.
                If you do not agree with any part of these terms, you may not use the platform.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">2. Description of Service</h2>
              <p>
                ElectronyOS is a property management platform that provides estate administrators,
                residents, and security personnel with tools for access control, billing,
                electricity management, and community communication.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">3. User Accounts</h2>
              <p>
                You are responsible for maintaining the confidentiality of your account credentials.
                You agree to notify your estate administrator immediately of any unauthorized use
                of your account. Each account is personal and non-transferable.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">4. Acceptable Use</h2>
              <p>You agree not to:</p>
              <ul className="list-disc pl-6 space-y-1">
                <li>Use the platform for any unlawful purpose</li>
                <li>Attempt to gain unauthorized access to other accounts</li>
                <li>Share visitor access codes with unauthorized individuals</li>
                <li>Interfere with or disrupt the platform&apos;s operation</li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">5. Payments & Billing</h2>
              <p>
                All payments processed through ElectronyOS are subject to the terms of the
                respective payment provider. Estate charges, service fees, and electricity
                purchases are set by your estate administrator.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">6. Limitation of Liability</h2>
              <p>
                ElectronyOS is provided &ldquo;as is&rdquo; without warranties of any kind. We shall not be
                liable for any indirect, incidental, or consequential damages arising from
                your use of the platform.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">7. Changes to Terms</h2>
              <p>
                We reserve the right to modify these terms at any time. Continued use of the
                platform after changes constitutes acceptance of the updated terms.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-gray-900">8. Contact</h2>
              <p>
                For questions about these Terms, please contact your estate administrator
                or reach out through the platform.
              </p>
            </section>
          </div>
        </div>

        <div className="text-center mt-8 text-sm text-gray-400">
          <Link href="/privacy" className="hover:text-indigo-500 hover:underline">
            Privacy Policy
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

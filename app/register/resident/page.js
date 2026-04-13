'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ShieldAlert } from 'lucide-react'

export default function ResidentRegistrationPage() {
  const router = useRouter()

  useEffect(() => {
    // Auto-redirect after 5 seconds
    const timeout = setTimeout(() => {
      router.push('/register')
    }, 5000)
    return () => clearTimeout(timeout)
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <ShieldAlert className="h-12 w-12 mx-auto text-destructive mb-2" />
          <CardTitle className="text-2xl font-bold">Registration Not Available</CardTitle>
          <CardDescription>
            Self-registration for residents is not available
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertDescription>
              Only estate administrators can create accounts. If you are a resident or security staff,
              your estate administrator will create your account for you.
            </AlertDescription>
          </Alert>

          <div className="flex flex-col gap-2">
            <Link href="/register">
              <Button variant="outline" className="w-full">
                Register as Estate Admin
              </Button>
            </Link>
            <Link href="/login">
              <Button className="w-full">
                Sign In
              </Button>
            </Link>
          </div>

          <p className="text-xs text-center text-muted-foreground">
            Redirecting to registration page in 5 seconds...
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

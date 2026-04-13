'use client'

import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Building2, AlertCircle } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold">Estate Admin Registration</h1>
          <p className="text-muted-foreground mt-2">Register your estate and become its administrator</p>
        </div>

        <Alert className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Only estate administrators can register. Residents and security staff
            are added by their estate admin after registration.
          </AlertDescription>
        </Alert>

        <Card className="hover:border-primary transition-colors">
          <CardHeader className="text-center">
            <Building2 className="h-12 w-12 mx-auto text-primary mb-2" />
            <CardTitle>Estate Registration</CardTitle>
            <CardDescription>
              Register a new estate and become its administrator
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="text-sm text-muted-foreground space-y-2 mb-4">
              <li>• Create and manage your estate</li>
              <li>• Add residents and security staff</li>
              <li>• Full administrative access</li>
            </ul>
            <Link href="/register/estate">
              <Button className="w-full">
                Register Estate
              </Button>
            </Link>
          </CardContent>
        </Card>

        <p className="text-sm text-center text-muted-foreground mt-6">
          Already have an account?{' '}
          <Link href="/login" className="text-primary hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}

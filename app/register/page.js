'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Building2, User } from 'lucide-react'

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold">Create Account</h1>
          <p className="text-muted-foreground mt-2">Choose your registration type</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Estate Registration */}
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

          {/* Resident Registration */}
          <Card className="hover:border-primary transition-colors">
            <CardHeader className="text-center">
              <User className="h-12 w-12 mx-auto text-primary mb-2" />
              <CardTitle>Resident Registration</CardTitle>
              <CardDescription>
                Register as a resident to join an existing estate
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="text-sm text-muted-foreground space-y-2 mb-4">
                <li>• Join an existing estate</li>
                <li>• Generate visitor codes</li>
                <li>• View charges and payments</li>
              </ul>
              <Link href="/register/resident">
                <Button variant="outline" className="w-full">
                  Register as Resident
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>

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

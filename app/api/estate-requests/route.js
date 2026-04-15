import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    const body = await request.json()
    const { estate_name, email, phone, estate_address, representative_name, whatsapp_number } = body

    // Validate required fields
    if (!estate_name || !estate_name.trim()) {
      return NextResponse.json({ error: 'Estate name is required' }, { status: 400 })
    }
    if (!email || !email.trim()) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }
    if (!phone || !phone.trim()) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 })
    }
    if (!estate_address || !estate_address.trim()) {
      return NextResponse.json({ error: 'Estate address is required' }, { status: 400 })
    }
    if (!representative_name || !representative_name.trim()) {
      return NextResponse.json({ error: 'Representative name is required' }, { status: 400 })
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email.trim())) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 })
    }

    const supabase = createAdminClient()

    // Check for duplicate request with same email
    const { data: existing, error: checkError } = await supabase
      .from('estate_requests')
      .select('id')
      .eq('email', email.trim().toLowerCase())
      .maybeSingle()

    if (checkError) {
      console.error('Error checking existing request:', checkError)
      return NextResponse.json(
        { error: 'Failed to process request. Please try again.' },
        { status: 500 }
      )
    }

    if (existing) {
      return NextResponse.json(
        { error: 'A request with this email already exists. We will contact you shortly.' },
        { status: 409 }
      )
    }

    // Insert into estate_requests table
    const { data, error: insertError } = await supabase
      .from('estate_requests')
      .insert({
        estate_name: estate_name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        estate_address: estate_address.trim(),
        representative_name: representative_name.trim(),
        whatsapp_number: whatsapp_number ? whatsapp_number.trim() : null,
        status: 'pending',
        created_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (insertError) {
      console.error('Error inserting estate request:', insertError)
      return NextResponse.json(
        { error: 'Failed to submit request. Please try again later.' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Your request has been submitted. We will contact you shortly.',
    })
  } catch (error) {
    console.error('Estate request error:', error)
    return NextResponse.json(
      { error: 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    )
  }
}

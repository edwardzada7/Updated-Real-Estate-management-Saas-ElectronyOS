'use client'

import { useState, useEffect } from 'react'
import QRCode from 'qrcode'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { QrCode, Download, RefreshCw } from 'lucide-react'

// Generate cryptographically secure random token
const generateSecureToken = () => {
  const array = new Uint8Array(24) // 24 bytes = 32 chars in base64
  crypto.getRandomValues(array)
  // Convert to URL-safe base64
  const base64 = btoa(String.fromCharCode(...array))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '')
  return `QR${base64}` // Prefix to identify as QR token
}

export default function ResidentQRCode({ profile, supabase, onTokenGenerated }) {
  const [qrDataUrl, setQrDataUrl] = useState(null)
  const [qrToken, setQrToken] = useState(null)
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    if (profile) {
      console.log('🔍 Profile loaded:', { id: profile.id, has_qr_token: !!profile.qr_token })
      if (profile.qr_token) {
        // Use existing token
        console.log('✅ Using existing QR token:', profile.qr_token.substring(0, 10) + '...')
        setQrToken(profile.qr_token)
        generateQRImage(profile.qr_token)
      } else {
        // Generate new secure token
        console.log('🆕 No QR token found, generating new one...')
        generateNewToken()
      }
    }
  }, [profile])

  // Generate new secure token and save
  const generateNewToken = async () => {
    if (!profile?.id || !supabase) return
    
    setGenerating(true)
    
    try {
      const newToken = generateSecureToken()
      console.log('🔐 Generated new token:', newToken.substring(0, 10) + '...')
      
      // Save to database
      const { error } = await supabase
        .from('profiles')
        .update({ qr_token: newToken })
        .eq('id', profile.id)
      
      if (error) {
        console.error('❌ Error saving QR token:', error)
      } else {
        console.log('✅ QR token saved to database')
        setQrToken(newToken)
        generateQRImage(newToken)
        if (onTokenGenerated) {
          onTokenGenerated(newToken)
        }
      }
    } catch (err) {
      console.error('❌ Error generating token:', err)
    }
    
    setGenerating(false)
  }

  // Generate QR code image
  const generateQRImage = async (token) => {
    try {
      const dataUrl = await QRCode.toDataURL(token, {
        width: 200,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff'
        },
        errorCorrectionLevel: 'H'
      })
      setQrDataUrl(dataUrl)
    } catch (err) {
      console.error('Error generating QR code:', err)
    }
  }

  // Download QR code as PNG
  const handleDownload = async () => {
    if (!qrToken) return

    try {
      const dataUrl = await QRCode.toDataURL(qrToken, {
        width: 400,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff'
        },
        errorCorrectionLevel: 'H'
      })

      const link = document.createElement('a')
      link.download = `resident-qr-${profile?.full_name?.replace(/\s+/g, '-') || 'code'}.png`
      link.href = dataUrl
      link.click()
    } catch (err) {
      console.error('Error downloading QR code:', err)
    }
  }

  // Regenerate QR token (for security)
  const handleRegenerate = async () => {
    if (confirm('Regenerate QR code? Your old QR code will no longer work.')) {
      await generateNewToken()
    }
  }

  if (!profile) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <QrCode className="h-5 w-5" />
          Your Resident ID
        </CardTitle>
        <CardDescription>Scan for quick identification at gate</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center">
        {qrDataUrl ? (
          <>
            <div className="bg-white p-3 rounded-lg border mb-3 shadow-sm">
              <img 
                src={qrDataUrl} 
                alt="Resident QR Code" 
                className="w-40 h-40"
              />
            </div>
            
            {/* Token Text Display */}
            {qrToken && (
              <div className="w-full mb-3 p-2 bg-muted rounded text-center">
                <p className="text-xs text-muted-foreground mb-1">Token ID:</p>
                <code className="text-xs font-mono break-all select-all">
                  {qrToken}
                </code>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1 h-6 text-xs"
                  onClick={() => {
                    navigator.clipboard.writeText(qrToken)
                    alert('Token copied to clipboard!')
                  }}
                >
                  Copy Token
                </Button>
              </div>
            )}
            
            <div className="flex gap-2 mt-2">
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="h-4 w-4 mr-1" />
                Download
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleRegenerate}
                disabled={generating}
              >
                <RefreshCw className={`h-4 w-4 mr-1 ${generating ? 'animate-spin' : ''}`} />
                Regenerate
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-3 text-center">
              Keep this QR code private. It's your digital ID.
            </p>
          </>
        ) : (
          <div className="w-40 h-40 bg-muted animate-pulse rounded-lg flex items-center justify-center">
            <QrCode className="h-8 w-8 text-muted-foreground" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

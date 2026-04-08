'use client'

import { useState, useEffect, useRef } from 'react'
import QRCode from 'qrcode'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { QrCode, Download } from 'lucide-react'

export default function ResidentQRCode({ profile, onQRGenerated }) {
  const [qrDataUrl, setQrDataUrl] = useState(null)
  const [qrValue, setQrValue] = useState(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    if (profile) {
      // Use existing qr_code or generate new one
      const qrCodeValue = profile.qr_code || generateQRValue(profile.id)
      setQrValue(qrCodeValue)
      
      // If no qr_code exists, notify parent to save it
      if (!profile.qr_code && onQRGenerated) {
        onQRGenerated(qrCodeValue)
      }

      // Generate QR code image
      generateQRImage(qrCodeValue)
    }
  }, [profile])

  // Generate unique QR value
  const generateQRValue = (profileId) => {
    const timestamp = Date.now().toString(36)
    const random = Math.random().toString(36).substring(2, 8)
    return `RES-${profileId.substring(0, 8)}-${timestamp}-${random}`.toUpperCase()
  }

  // Generate QR code image
  const generateQRImage = async (value) => {
    try {
      const dataUrl = await QRCode.toDataURL(value, {
        width: 200,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff'
        },
        errorCorrectionLevel: 'M'
      })
      setQrDataUrl(dataUrl)
    } catch (err) {
      console.error('Error generating QR code:', err)
    }
  }

  // Download QR code as PNG
  const handleDownload = async () => {
    if (!qrValue) return

    try {
      const dataUrl = await QRCode.toDataURL(qrValue, {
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

  if (!profile) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <QrCode className="h-5 w-5" />
          Your Resident ID
        </CardTitle>
        <CardDescription>Scan for quick identification</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center">
        {qrDataUrl ? (
          <>
            <div className="bg-white p-3 rounded-lg border mb-3">
              <img 
                src={qrDataUrl} 
                alt="Resident QR Code" 
                className="w-40 h-40"
              />
            </div>
            <p className="text-xs text-muted-foreground mb-3 font-mono break-all text-center max-w-[200px]">
              {qrValue}
            </p>
            <Button variant="outline" size="sm" onClick={handleDownload}>
              <Download className="h-4 w-4 mr-2" />
              Download PNG
            </Button>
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

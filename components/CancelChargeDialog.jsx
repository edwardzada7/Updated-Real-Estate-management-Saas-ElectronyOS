'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertTriangle, Loader2 } from 'lucide-react'

export default function CancelChargeDialog({ charge, open, onOpenChange, onCancelled }) {
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const reset = () => {
    setReason('')
    setError('')
    setSubmitting(false)
  }

  const handleClose = (v) => {
    if (!v) reset()
    onOpenChange(v)
  }

  const submit = async () => {
    setError('')
    if (!reason.trim()) {
      setError('Please provide a reason for cancellation')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/charges/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ charge_id: charge?.id, reason: reason.trim() }),
      })
      const body = await res.json()
      if (!res.ok) {
        setError(body.error || 'Failed to cancel charge')
        setSubmitting(false)
        return
      }
      reset()
      onOpenChange(false)
      onCancelled?.(body.charge)
    } catch (e) {
      setError('Unexpected error')
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel charge</DialogTitle>
          <DialogDescription>
            This will mark the charge as cancelled. It will remain visible in history
            but stop counting as pending debt.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {charge && (
            <div className="text-sm p-3 rounded-lg bg-muted/50 border">
              <p className="font-medium">{charge.title}</p>
              <p className="text-xs text-muted-foreground">
                Resident: {charge?.profiles?.full_name || 'Unknown'} · Amount:{' '}
                {Number(charge.amount).toLocaleString('en-NG', { style: 'currency', currency: 'NGN' }).replace('NGN', '₦')}
              </p>
            </div>
          )}
          <div className="space-y-2">
            <Label>Cancellation reason</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Duplicate entry, billing correction, resident not eligible..."
              rows={4}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)} disabled={submitting}>
            Keep Charge
          </Button>
          <Button variant="destructive" onClick={submit} disabled={submitting}>
            {submitting ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Cancelling...
              </span>
            ) : (
              'Cancel Charge'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

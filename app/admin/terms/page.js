'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  ScrollText,
  Save,
  CheckCircle,
  AlertTriangle,
  Loader2,
  RefreshCw,
  History,
  Users,
} from 'lucide-react'

export default function AdminTermsPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [latest, setLatest] = useState(null)
  const [versions, setVersions] = useState([])
  const [acceptanceCount, setAcceptanceCount] = useState(0)
  const [totalResidents, setTotalResidents] = useState(0)
  const [title, setTitle] = useState('Estate Rules & Terms')
  const [content, setContent] = useState('')
  const [requireAcceptance, setRequireAcceptance] = useState(true)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const r = await fetch('/api/admin/terms', { cache: 'no-store' })
      const b = await r.json()
      if (!r.ok) {
        setError(b.error || 'Failed to load terms')
      } else {
        setLatest(b.latest || null)
        setVersions(b.versions || [])
        setAcceptanceCount(b.acceptance_count || 0)
        setTotalResidents(b.total_residents || 0)
        if (b.latest) {
          setTitle(b.latest.title || 'Estate Rules & Terms')
          setContent(b.latest.content || '')
          setRequireAcceptance(!!b.latest.require_acceptance)
        }
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleSave = async () => {
    if (!content.trim()) {
      setError('Content cannot be empty')
      return
    }
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const r = await fetch('/api/admin/terms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, require_acceptance: requireAcceptance }),
      })
      const b = await r.json()
      if (!r.ok) {
        setError(b.error || 'Failed to save')
      } else {
        setSuccess(`Saved as version ${b.terms?.version}. ${requireAcceptance ? 'Residents will be prompted to re-accept.' : 'No re-acceptance required.'}`)
        await load()
        setTimeout(() => setSuccess(''), 5000)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const loadVersion = (v) => {
    setTitle(v.title)
    setContent(v.content)
    setRequireAcceptance(!!v.require_acceptance)
  }

  return (
    <main className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <ScrollText className="h-6 w-6" /> Estate Rules & Terms
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Versioned terms — residents will be required to re-accept when you publish a new version (if enabled)
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="p-4 rounded-xl bg-blue-50 border border-blue-100">
          <p className="text-xs text-blue-700 uppercase font-medium">Current Version</p>
          <p className="text-2xl font-bold text-blue-700">v{latest?.version ?? '—'}</p>
          <p className="text-xs text-blue-600/80 mt-1">{latest ? new Date(latest.created_at).toLocaleDateString() : 'Not yet published'}</p>
        </div>
        <div className="p-4 rounded-xl bg-green-50 border border-green-100">
          <p className="text-xs text-green-700 uppercase font-medium">Acceptance Rate</p>
          <p className="text-2xl font-bold text-green-700">
            {totalResidents > 0 ? Math.round((acceptanceCount / totalResidents) * 100) : 0}%
          </p>
          <p className="text-xs text-green-600/80 mt-1">{acceptanceCount} / {totalResidents} residents</p>
        </div>
        <div className="p-4 rounded-xl bg-purple-50 border border-purple-100">
          <p className="text-xs text-purple-700 uppercase font-medium">Total Versions</p>
          <p className="text-2xl font-bold text-purple-700">{versions.length}</p>
          <p className="text-xs text-purple-600/80 mt-1">Full version history below</p>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert>
          <CheckCircle className="h-4 w-4" />
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      )}

      <Card className="rounded-2xl shadow-sm border-0">
        <CardHeader>
          <CardTitle>Edit Terms</CardTitle>
          <CardDescription>
            Saving will create a new version. Toggle "Require re-acceptance" to force all residents
            to accept again on their next dashboard visit.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} maxLength={200} />
          </div>
          <div className="space-y-2">
            <Label>Content (markdown / plain text)</Label>
            <Textarea
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder="Enter the full estate rules and terms here..."
              rows={14}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">{content.length} characters</p>
          </div>
          <div className="flex items-center gap-3">
            <input
              id="requireAccept"
              type="checkbox"
              checked={requireAcceptance}
              onChange={e => setRequireAcceptance(e.target.checked)}
              className="h-4 w-4"
            />
            <Label htmlFor="requireAccept" className="cursor-pointer">
              Require residents to re-accept this updated version
            </Label>
          </div>
          <div className="flex gap-2 pt-2 border-t">
            <Button onClick={handleSave} disabled={saving || !content.trim()}>
              {saving ? (
                <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Saving...</span>
              ) : (
                <span className="flex items-center gap-2"><Save className="h-4 w-4" /> Save as New Version</span>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm border-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><History className="h-5 w-5" /> Version History</CardTitle>
          <CardDescription>Click a version to preview / restore its content into the editor</CardDescription>
        </CardHeader>
        <CardContent>
          {versions.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">No versions yet. Save your first version above.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {versions.map(v => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => loadVersion(v)}
                  className="w-full text-left p-3 rounded-lg border bg-muted/30 hover:bg-muted/60 transition"
                >
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <p className="font-medium">v{v.version} — {v.title}</p>
                      <p className="text-xs text-muted-foreground line-clamp-1">{v.content.slice(0, 120)}{v.content.length > 120 ? '…' : ''}</p>
                    </div>
                    <div className="text-right text-xs">
                      <p>{new Date(v.created_at).toLocaleString()}</p>
                      <p className={`${v.require_acceptance ? 'text-blue-600' : 'text-muted-foreground'}`}>
                        {v.require_acceptance ? 'Re-accept required' : 'Silent update'}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  )
}

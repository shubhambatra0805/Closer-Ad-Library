"use client"
import React, { useState } from 'react'
import Button from './ui/Button'
import Dialog from './ui/Dialog'
import { Input } from './ui/Field'
import { useToast } from './ui/Toast'
import { rightsNote } from '../lib/rights'

async function callQuery(queryId: string, init: RequestInit) {
  const token = await (await import('../lib/firebaseClient')).getIdToken()
  const resp = await fetch(`/api/queries/${encodeURIComponent(queryId)}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  })
  if (!resp.ok) throw new Error(await resp.text())
}

// Render these only while open, so each opening starts from the video's current values.
export function EditRightsDialog({ queryId, days, used, live, onClose, onSaved }: { queryId: string, days?: number | null, used: number, live: boolean, onClose: () => void, onSaved: (days: number) => void }) {
  const [value, setValue] = useState<number>(days ?? 30)
  const [saving, setSaving] = useState(false)
  const toast = useToast()

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (value <= 0) return
    setSaving(true)
    try {
      await callQuery(queryId, { method: 'PATCH', body: JSON.stringify({ days: value }) })
      toast({ tone: 'success', title: 'Rights period updated', message: `Usage rights set to ${value} day${value === 1 ? '' : 's'}.` })
      onSaved(value)
    } catch (err) {
      console.error('[EditRightsDialog] Error updating days:', err)
      toast({ tone: 'error', title: "Couldn't update rights period", message: 'Please try again.' })
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onClose={() => { if (!saving) onClose() }}
      title="Edit rights period"
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" form="rights-form" disabled={value <= 0} loading={saving}>{saving ? 'Saving...' : 'Save'}</Button>
      </>}
    >
      <form id="rights-form" onSubmit={save}>
        <label htmlFor="rights-days" className="mb-1.5 block text-sm font-medium text-slate-700">Days you can run this video as an ad</label>
        <Input
          id="rights-days"
          type="number"
          min="1"
          value={value || ''}
          onChange={e => setValue(parseInt(e.target.value) || 0)}
          disabled={saving}
          aria-describedby="rights-note"
        />
        <div id="rights-note" className="mt-3 text-sm text-slate-600">
          <p aria-live="polite">{value > 0 ? rightsNote(value, used, live) : 'Enter at least 1 day.'}</p>
          <p className="mt-1 text-xs text-slate-500">Only days with a live ad count. Paused days don't.</p>
        </div>
      </form>
    </Dialog>
  )
}

export function DeleteVideoDialog({ queryId, totalAds, onClose, onDeleted }: { queryId: string, totalAds: number, onClose: () => void, onDeleted: () => void }) {
  const [deleting, setDeleting] = useState(false)
  const toast = useToast()

  const remove = async () => {
    setDeleting(true)
    try {
      await callQuery(queryId, { method: 'DELETE' })
      toast({ tone: 'success', title: 'Video deleted', message: 'The video and its tracked ads have been removed.' })
      onDeleted()
    } catch (err) {
      console.error('[DeleteVideoDialog] Error deleting video:', err)
      toast({ tone: 'error', title: "Couldn't delete video", message: 'Please try again.' })
      setDeleting(false)
    }
  }

  return (
    <Dialog
      open
      onClose={() => { if (!deleting) onClose() }}
      title="Delete this video?"
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={deleting}>Cancel</Button>
        <Button onClick={remove} loading={deleting} className="!bg-red-600 hover:!bg-red-700 active:!bg-red-800">{deleting ? 'Deleting...' : 'Delete'}</Button>
      </>}
    >
      <p className="text-sm text-slate-600">
        This will permanently remove the video{totalAds > 0 && ` and its ${totalAds} tracked ad${totalAds === 1 ? '' : 's'}`}. This can't be undone.
      </p>
    </Dialog>
  )
}

"use client"
import React, { useState } from 'react'
import { notFound } from 'next/navigation'
import PageHeader from '../../components/ui/PageHeader'
import { Field, Input } from '../../components/ui/Field'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import CopyableId from '../../components/ui/CopyableId'
import { CheckIcon, AlertIcon, InstagramIcon, ExternalLinkIcon } from '../../components/ui/Icons'

type Result = {
  status?: 'correct' | 'wrong' | 'not_found'
  message?: string
  correctCode?: string
  givenCodeBelongsTo?: string | null
  content?: { permalink?: string; partnership_info?: { ad_eligibility?: string; permission_status?: string; tagged_partner?: { display_name?: string } }[] } | null
}

export default function AdCodeCheckPage(): React.ReactElement {
  // Disabled until the Meta token works again (every lookup returns 401). Remove this line to bring the page back.
  notFound()
  const [url, setUrl] = useState('')
  const [adCode, setAdCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  // Ad code as it was when checked, so editing the field doesn't change the shown verdict
  const [checkedCode, setCheckedCode] = useState('')

  async function check(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setResult(null)
    setCheckedCode(adCode.trim())
    try {
      const res = await fetch('/api/adcode-check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url, adCode }) })
      setResult(await res.json())
    } catch {
      setResult({ message: 'Network error. Check your connection and try again.' })
    } finally {
      setLoading(false)
    }
  }

  const info = result?.content?.partnership_info?.[0]

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Ad code checker"
        meta={<span className="text-sm text-slate-500">Check that a creator's ad code belongs to their reel. If it doesn't, get the correct one from Meta.</span>}
      />
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <form onSubmit={check}>
          <div className="space-y-6 p-5 sm:p-6">
            <Field label="Reel link" required>
              <Input type="url" required value={url} onChange={e => setUrl(e.target.value)} placeholder="https://www.instagram.com/reel/..." icon={<InstagramIcon className="h-4 w-4" />} />
            </Field>
            <Field label="Ad code" hint="Leave blank to just fetch the reel's ad code.">
              <Input value={adCode} onChange={e => setAdCode(e.target.value)} placeholder="adcode-..." className="font-mono" spellCheck={false} autoComplete="off" />
            </Field>
          </div>
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-5 py-4 sm:px-6">
            <Button type="submit" loading={loading} disabled={!url.trim()}>
              {loading ? 'Checking…' : adCode.trim() ? 'Check Ad Code' : 'Fetch Ad Code'}
            </Button>
          </div>
        </form>

        {result && (
          <section role="status" aria-live="polite" className="space-y-4 border-t border-slate-200 p-5 sm:p-6">
            {!result.status && <Alert tone="error">{result.message || 'Something went wrong.'}</Alert>}

            {result.status === 'correct' && (
              <div className="flex gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800">
                <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
                Correct: this ad code belongs to this reel.
              </div>
            )}

            {result.status === 'wrong' && (
              <>
                {checkedCode
                  ? <Alert tone="error"><span className="font-medium">Wrong ad code.</span> Use the correct code below.</Alert>
                  : <div className="flex gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800"><CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />Ad code found.</div>}
                {result.correctCode && (
                  <div className="break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm">
                    <CopyableId label="Correct code" value={result.correctCode} />
                  </div>
                )}
              </>
            )}

            {result.status === 'not_found' && (
              <Alert tone="warning">Meta has no ad code for this reel for your brand. The creator may not have tagged the brand as a partner or granted ad permission.</Alert>
            )}

            {result.givenCodeBelongsTo && (
              <p className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
                <AlertIcon className="h-4 w-4 shrink-0 text-slate-400" />
                The code you entered belongs to:
                <a href={result.givenCodeBelongsTo} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 break-all font-medium text-primary-600 hover:underline">
                  {result.givenCodeBelongsTo}<ExternalLinkIcon className="h-3.5 w-3.5 shrink-0" />
                </a>
              </p>
            )}

            {info && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500">Eligibility</span><Badge>{info.ad_eligibility ?? '—'}</Badge>
                <span className="ml-2 text-slate-500">Permission</span><Badge>{info.permission_status ?? '—'}</Badge>
                {info.tagged_partner?.display_name && <><span className="ml-2 text-slate-500">Partner</span><Badge tone="brand">{info.tagged_partner.display_name}</Badge></>}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  )
}

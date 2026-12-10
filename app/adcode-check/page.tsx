"use client"
import React, { useState } from 'react'

type Result = {
  status?: 'correct' | 'wrong' | 'not_found'
  message?: string
  correctCode?: string
  givenCodeBelongsTo?: string | null
  content?: { permalink?: string; partnership_info?: { ad_eligibility?: string; permission_status?: string; tagged_partner?: { display_name?: string } }[] } | null
}

export default function AdCodeCheckPage(): React.ReactElement {
  const [url, setUrl] = useState('')
  const [adCode, setAdCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<Result | null>(null)

  async function check(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setResult(null)
    try {
      const res = await fetch('/api/adcode-check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url, adCode }) })
      setResult(await res.json())
    } catch {
      setResult({ message: 'Network error' })
    } finally {
      setLoading(false)
    }
  }

  const info = result?.content?.partnership_info?.[0]
  const box = result?.status === 'correct' ? 'border-green-300 bg-green-50' : result?.status === 'wrong' ? 'border-red-300 bg-red-50' : 'border-yellow-300 bg-yellow-50'

  return (
    <main className="p-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-xl font-semibold mb-1">Ad Code Checker</h1>
        <p className="text-sm text-gray-600 mb-4">Check that a creator's ad code belongs to their reel. If it doesn't, get the correct one from Meta.</p>

        <form onSubmit={check} className="bg-white border rounded-lg p-4 space-y-3">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Reel link</span>
            <input required value={url} onChange={e => setUrl(e.target.value)} placeholder="https://www.instagram.com/reel/..." className="mt-1 w-full border rounded-md px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Ad code (leave blank to just fetch it)</span>
            <input value={adCode} onChange={e => setAdCode(e.target.value)} placeholder="adcode-..." className="mt-1 w-full border rounded-md px-3 py-2 text-sm font-mono" />
          </label>
          <button disabled={loading} className="px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-medium disabled:opacity-50">
            {loading ? 'Checking…' : 'Check'}
          </button>
        </form>

        {result && (
          <div role="status" className={`mt-4 border rounded-lg p-4 text-sm space-y-2 ${result.status ? box : 'border-red-300 bg-red-50'}`}>
            {!result.status && <p className="text-red-700">Error: {result.message}</p>}
            {result.status === 'correct' && <p className="font-semibold text-green-800">✅ Correct: this ad code belongs to this reel.</p>}
            {result.status === 'wrong' && (
              <>
                <p className="font-semibold text-red-800">❌ {adCode.trim() ? 'Wrong ad code.' : 'Ad code found.'} Correct code:</p>
                <div className="flex gap-2 items-start">
                  <code className="flex-1 break-all bg-white border rounded px-2 py-1">{result.correctCode}</code>
                  <button type="button" onClick={() => navigator.clipboard.writeText(result.correctCode || '')} className="px-3 py-1 border rounded bg-white hover:bg-gray-50">Copy</button>
                </div>
              </>
            )}
            {result.status === 'not_found' && (
              <p className="font-semibold text-yellow-800">⚠️ Meta has no ad code for this reel for your brand. The creator may not have tagged the brand as a partner or granted ad permission.</p>
            )}
            {result.givenCodeBelongsTo && <p>The code you entered belongs to: <a href={result.givenCodeBelongsTo} target="_blank" rel="noreferrer" className="text-indigo-600 underline break-all">{result.givenCodeBelongsTo}</a></p>}
            {info && (
              <p className="text-gray-700">
                Eligibility: <b>{info.ad_eligibility ?? '—'}</b> · Permission: <b>{info.permission_status ?? '—'}</b>
                {info.tagged_partner?.display_name && <> · Partner: <b>{info.tagged_partner.display_name}</b></>}
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  )
}

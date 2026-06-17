'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

function toSlug(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, '-').replace(/\//g, '-')
}

export default function Home() {
  const router = useRouter()
  const [communityName, setCommunityName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function enter(e: React.FormEvent) {
    e.preventDefault()
    if (!communityName.trim()) return
    setLoading(true)
    setError('')

    const slug = toSlug(communityName)

    const { data: existing } = await supabase
      .from('communities')
      .select('slug')
      .eq('slug', slug)
      .single()

    if (existing) {
      router.push(`/c/${slug}`)
      return
    }

    const { error: err } = await supabase
      .from('communities')
      .insert({ name: communityName.trim(), slug })

    if (err) {
      console.error('insert error:', err)
      setError(`שגיאה: ${err.message}`)
      setLoading(false)
      return
    }

    router.push(`/c/${slug}`)
  }

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
      <div className="text-5xl mb-5">🍲</div>
      <h1 className="text-3xl font-bold text-gray-800 mb-2">ארוחות לאחר לידה</h1>
      <p className="text-gray-500 mb-8 max-w-xs">הזיני את שם היישוב שלך כדי לצפות באירועים ולהשתבץ</p>

      <form onSubmit={enter} className="w-full max-w-sm space-y-3">
        <input
          type="text"
          required
          value={communityName}
          onChange={e => setCommunityName(e.target.value)}
          placeholder="שם היישוב, למשל: כפר יונה"
          className="w-full border-2 border-gray-200 rounded-2xl px-5 py-3.5 text-base focus:outline-none focus:border-orange-300 text-center"
        />
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <button
          type="submit"
          disabled={loading || !communityName.trim()}
          className="w-full py-3.5 rounded-2xl text-white font-semibold text-base disabled:opacity-60"
          style={{ background: 'var(--primary)' }}
        >
          {loading ? 'נכנסת...' : 'כניסה לדף היישוב'}
        </button>
      </form>

      <p className="text-xs text-gray-400 mt-6">
        אם היישוב לא קיים עדיין — ייפתח דף חדש עבורו
      </p>
    </div>
  )
}

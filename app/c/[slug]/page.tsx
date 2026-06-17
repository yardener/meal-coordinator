'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase, type Birth } from '@/lib/supabase'
import { format, parseISO } from 'date-fns'
import { he } from 'date-fns/locale'

export default function CommunityPage() {
  const params = useParams<{ slug: string }>()
  const slug = decodeURIComponent(params.slug)
  const [communityName, setCommunityName] = useState('')
  const [births, setBirths] = useState<Birth[]>([])
  const [loading, setLoading] = useState(true)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteEmail, setDeleteEmail] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    async function load() {
      console.log('looking for slug:', slug)
      const { data: community, error: communityError } = await supabase
        .from('communities')
        .select('id, name')
        .eq('slug', slug)
        .single()

      console.log('community result:', community, 'error:', communityError)
      if (!community) { setLoading(false); return }
      setCommunityName(community.name)

      const { data } = await supabase
        .from('births')
        .select('*')
        .eq('community_id', community.id)
        .gte('end_date', new Date().toISOString().split('T')[0])
        .order('start_date', { ascending: true })
      setBirths(data || [])
      setLoading(false)
    }
    load()
  }, [slug])

  const birthToDelete = births.find(b => b.id === deleteId)

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault()
    if (!birthToDelete) return
    setDeleting(true)
    setDeleteError('')

    if (deleteEmail.trim().toLowerCase() !== birthToDelete.created_by_email.toLowerCase()) {
      setDeleteError('כתובת האימייל אינה תואמת. רק מי שיצרה את האירוע יכולה למחוק אותו.')
      setDeleting(false)
      return
    }

    const { error } = await supabase.from('births').delete().eq('id', deleteId!)
    if (error) { setDeleteError('שגיאה במחיקה, נסי שוב'); setDeleting(false); return }

    setBirths(prev => prev.filter(b => b.id !== deleteId))
    setDeleteId(null)
    setDeleteEmail('')
    setDeleting(false)
  }

  if (loading) return <div className="text-center py-16 text-gray-400">טוענת...</div>

  if (!communityName) return (
    <div className="text-center py-16">
      <p className="text-gray-500 text-lg">היישוב לא נמצא</p>
      <p className="text-xs text-gray-400 mt-2 dir-ltr" dir="ltr">slug: {slug}</p>
      <Link href="/" className="text-sm mt-3 inline-block" style={{ color: 'var(--primary)' }}>חזרה לדף הבית</Link>
    </div>
  )

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-sm text-gray-400 mb-0.5">📍 {communityName}</p>
          <h2 className="text-2xl font-bold text-gray-800">אירועי לידה פעילים</h2>
        </div>
        <Link href={`/c/${slug}/new`}
          className="px-4 py-2 rounded-xl text-white font-medium text-sm flex-shrink-0"
          style={{ background: 'var(--primary)' }}>
          + אירוע חדש
        </Link>
      </div>

      {!loading && births.length === 0 && (
        <div className="text-center py-16">
          <div className="text-5xl mb-4">🍼</div>
          <p className="text-gray-500 text-lg">אין כרגע אירועי לידה פעילים</p>
          <p className="text-gray-400 mt-1">לחצי על &quot;אירוע חדש&quot; כדי להוסיף</p>
        </div>
      )}

      <div className="space-y-3">
        {births.map(birth => {
          const prefLabel =
            birth.meal_preference === 'lunch' ? '🥗 צהריים' :
            birth.meal_preference === 'dinner' ? '🍽️ ערב' : '🥗🍽️ צהריים או ערב'

          return (
            <div key={birth.id} className="rounded-2xl border border-orange-100 overflow-hidden" style={{ background: 'white' }}>
              <Link href={`/birth/${birth.id}`}>
                <div className="p-5 hover:bg-orange-50 transition-colors">
                  <div className="flex items-start justify-between">
                    <h3 className="text-lg font-bold text-gray-800">{birth.mother_name}</h3>
                    <span className="text-xs px-2 py-1 rounded-full font-medium flex-shrink-0"
                      style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}>
                      {prefLabel}
                    </span>
                  </div>
                  <div className="mt-2 text-sm text-gray-500">
                    📅 {format(parseISO(birth.start_date), 'd בMMMM', { locale: he })} – {format(parseISO(birth.end_date), 'd בMMMM yyyy', { locale: he })}
                  </div>
                  {birth.children_count > 0 && (
                    <p className="mt-1 text-sm text-gray-500">👧 {birth.children_count} ילדים</p>
                  )}
                  {birth.dietary_notes && (
                    <div className="mt-2 text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-1.5">
                      ⚠️ {birth.dietary_notes}
                    </div>
                  )}
                  <div className="mt-3 text-sm font-medium" style={{ color: 'var(--primary)' }}>
                    לחצי להשתבצות לארוחה ←
                  </div>
                </div>
              </Link>
              <div className="border-t border-orange-50 px-5 py-2.5 flex justify-end">
                <button onClick={() => { setDeleteId(birth.id); setDeleteEmail(''); setDeleteError('') }}
                  className="text-xs text-red-400 hover:text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors">
                  🗑️ מחיקת אירוע
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {deleteId && birthToDelete && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4" onClick={() => setDeleteId(null)}>
          <div className="w-full max-w-sm rounded-2xl p-6" style={{ background: 'white' }} onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-800 mb-1">מחיקת האירוע</h3>
            <p className="text-sm text-gray-500 mb-4">
              כדי למחוק את האירוע של <strong>{birthToDelete.mother_name}</strong>, הכניסי את האימייל של מי שיצרה אותו.
            </p>
            <form onSubmit={handleDelete} className="space-y-3">
              <input type="email" required value={deleteEmail}
                onChange={e => setDeleteEmail(e.target.value)}
                placeholder="אימייל יוצרת האירוע" dir="ltr"
                className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-red-300" />
              {deleteError && <p className="text-red-600 text-sm">{deleteError}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setDeleteId(null)}
                  className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-medium text-sm">ביטול</button>
                <button type="submit" disabled={deleting}
                  className="flex-1 py-3 rounded-xl text-white font-semibold text-sm bg-red-500 disabled:opacity-60">
                  {deleting ? 'מוחקת...' : 'מחיקה'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

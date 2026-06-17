'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { addDays, format } from 'date-fns'

export default function NewBirth() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const today = format(new Date(), 'yyyy-MM-dd')
  const defaultEnd = format(addDays(new Date(), 14), 'yyyy-MM-dd')

  const [form, setForm] = useState({
    mother_name: '',
    community_name: '',
    start_date: today,
    end_date: defaultEnd,
    meal_preference: 'both',
    dietary_notes: '',
    children_count: 0,
    every_other_day: false,
    skip_weekend: true,
    creator_phone: '',
    created_by_name: '',
    created_by_email: '',
  })

  function update(field: string, value: string | boolean | number) {
    setForm(f => ({ ...f, [field]: value }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    let communityId: string
    const { data: existing } = await supabase
      .from('communities')
      .select('id')
      .ilike('name', form.community_name.trim())
      .single()

    if (existing) {
      communityId = existing.id
    } else {
      const { data: created, error: err } = await supabase
        .from('communities')
        .insert({ name: form.community_name.trim() })
        .select('id')
        .single()
      if (err || !created) { setError('שגיאה ביצירת הקהילה'); setLoading(false); return }
      communityId = created.id
    }

    const { data: birth, error: err2 } = await supabase
      .from('births')
      .insert({
        community_id: communityId,
        mother_name: form.mother_name.trim(),
        start_date: form.start_date,
        end_date: form.end_date,
        meal_preference: form.meal_preference,
        dietary_notes: form.dietary_notes.trim(),
        children_count: form.children_count,
        every_other_day: form.every_other_day,
        skip_weekend: form.skip_weekend,
        creator_phone: form.creator_phone.trim(),
        created_by_name: form.created_by_name.trim(),
        created_by_email: form.created_by_email.trim(),
      })
      .select('id')
      .single()

    if (err2 || !birth) { setError('שגיאה ביצירת האירוע'); setLoading(false); return }
    router.push(`/birth/${birth.id}`)
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800">אירוע לידה חדש</h2>
        <p className="text-gray-500 mt-1">מלאי את הפרטים ושתפי את הקישור עם החברות</p>
      </div>

      <form onSubmit={submit} className="space-y-5">

        {/* פרטי האמא */}
        <div className="rounded-2xl p-5 border border-orange-100 space-y-4" style={{ background: 'white' }}>
          <h3 className="font-semibold text-gray-700">פרטי האמא</h3>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">שם האמא *</label>
            <input type="text" required value={form.mother_name}
              onChange={e => update('mother_name', e.target.value)}
              placeholder="לדוגמה: שרה כהן"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">שם היישוב *</label>
            <input type="text" required value={form.community_name}
              onChange={e => update('community_name', e.target.value)}
              placeholder="לדוגמה: כפר יונה"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              כמה ילדים אוכלים בבית? <span className="text-gray-400 font-normal">(לא חובה)</span>
            </label>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => update('children_count', Math.max(0, form.children_count - 1))}
                className="w-9 h-9 rounded-full border border-gray-200 text-lg text-gray-600 hover:border-orange-300 flex items-center justify-center">−</button>
              <span className="text-lg font-semibold w-8 text-center text-gray-800">{form.children_count}</span>
              <button type="button" onClick={() => update('children_count', form.children_count + 1)}
                className="w-9 h-9 rounded-full border border-gray-200 text-lg text-gray-600 hover:border-orange-300 flex items-center justify-center">+</button>
              <span className="text-sm text-gray-400">{form.children_count === 0 ? 'לא הוגדר' : `${form.children_count} ילדים`}</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              מגבלות תזונה / אלרגיות <span className="text-gray-400 font-normal">(לא חובה)</span>
            </label>
            <textarea value={form.dietary_notes}
              onChange={e => update('dietary_notes', e.target.value)}
              placeholder="לדוגמה: לא אוכלים בשר, אלרגיה לבוטנים..."
              rows={2}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300 resize-none"
            />
          </div>
        </div>

        {/* סוג ארוחות */}
        <div className="rounded-2xl p-5 border border-orange-100 space-y-4" style={{ background: 'white' }}>
          <h3 className="font-semibold text-gray-700">סוג ארוחות</h3>
          <p className="text-sm text-gray-500 -mt-2">איזה ארוחות תרצי לקבל? חברות יוכלו לבחור איזו להכין.</p>

          <div className="flex gap-3">
            {[
              { value: 'lunch', label: '🥗 צהריים בלבד' },
              { value: 'dinner', label: '🍽️ ערב בלבד' },
              { value: 'both', label: '🥗🍽️ צהריים או ערב' },
            ].map(opt => (
              <label key={opt.value} className="flex-1 cursor-pointer">
                <input type="radio" name="meal_preference" value={opt.value}
                  checked={form.meal_preference === opt.value}
                  onChange={e => update('meal_preference', e.target.value)}
                  className="sr-only"
                />
                <div className={`text-center py-2.5 px-1 rounded-xl text-sm font-medium border-2 transition-colors ${
                  form.meal_preference === opt.value ? 'border-orange-400 text-orange-700' : 'border-gray-200 text-gray-500'
                }`} style={form.meal_preference === opt.value ? { background: 'var(--primary-light)' } : {}}>
                  {opt.label}
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* תאריכים והגדרות */}
        <div className="rounded-2xl p-5 border border-orange-100 space-y-4" style={{ background: 'white' }}>
          <h3 className="font-semibold text-gray-700">תאריכים והגדרות</h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">מתאריך *</label>
              <input type="date" required value={form.start_date}
                onChange={e => update('start_date', e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">עד תאריך *</label>
              <input type="date" required value={form.end_date}
                onChange={e => update('end_date', e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300"
              />
            </div>
          </div>

          <div className="space-y-3 pt-1">
            {/* דלג על שישי-שבת */}
            <div className="flex items-center gap-3">
              <div onClick={() => update('skip_weekend', !form.skip_weekend)}
                className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 cursor-pointer ${form.skip_weekend ? 'bg-orange-400' : 'bg-gray-200'}`}>
                <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${form.skip_weekend ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-700">לדלג על שישי ושבת</p>
                <p className="text-xs text-gray-400">ימי שישי ושבת לא יופיעו בלוח</p>
              </div>
            </div>

            {/* יום כן יום לא */}
            <div className="flex items-center gap-3">
              <div onClick={() => update('every_other_day', !form.every_other_day)}
                className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 cursor-pointer ${form.every_other_day ? 'bg-orange-400' : 'bg-gray-200'}`}>
                <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${form.every_other_day ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-700">ארוחה יום כן יום לא</p>
                <p className="text-xs text-gray-400">ארוחות כל יומיים במקום כל יום</p>
              </div>
            </div>

          </div>
        </div>

        {/* פרטי יוצרת האירוע */}
        <div className="rounded-2xl p-5 border border-orange-100 space-y-4" style={{ background: 'white' }}>
          <h3 className="font-semibold text-gray-700">הפרטים שלך</h3>
          <p className="text-sm text-gray-500 -mt-2">יוצגו בדף האירוע לפנייה לשאלות</p>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">שמך *</label>
            <input type="text" required value={form.created_by_name}
              onChange={e => update('created_by_name', e.target.value)}
              placeholder="שמך המלא"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">טלפון <span className="text-gray-400 font-normal">(לא חובה)</span></label>
            <input type="tel" value={form.creator_phone}
              onChange={e => update('creator_phone', e.target.value)}
              placeholder="050-0000000" dir="ltr"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">כתובת אימייל *</label>
            <input type="email" required value={form.created_by_email}
              onChange={e => update('created_by_email', e.target.value)}
              placeholder="your@email.com" dir="ltr"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300"
            />
          </div>
        </div>

        {error && <div className="text-red-600 text-sm bg-red-50 rounded-xl px-4 py-3">{error}</div>}

        <button type="submit" disabled={loading}
          className="w-full py-3 rounded-xl text-white font-semibold text-base transition-opacity disabled:opacity-60"
          style={{ background: 'var(--primary)' }}>
          {loading ? 'יוצרת אירוע...' : 'צרי אירוע לידה'}
        </button>
      </form>
    </div>
  )
}

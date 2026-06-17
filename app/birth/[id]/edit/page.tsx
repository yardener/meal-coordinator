'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase, type Birth } from '@/lib/supabase'
import { addDays, format } from 'date-fns'

export default function EditBirth() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [step, setStep] = useState<'verify' | 'edit'>('verify')
  const [verifyEmail, setVerifyEmail] = useState('')
  const [verifyError, setVerifyError] = useState('')
  const [birth, setBirth] = useState<Birth | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const [form, setForm] = useState({
    mother_name: '',
    start_date: '',
    end_date: '',
    meal_preference: 'both',
    dietary_notes: '',
    children_count: 0,
    every_other_day: false,
    skip_weekend: true,
    creator_phone: '',
    created_by_name: '',
    created_by_email: '',
  })

  useEffect(() => {
    async function load() {
      const { data } = await supabase.from('births').select('*').eq('id', id).single()
      setBirth(data)
      if (data) {
        setForm({
          mother_name: data.mother_name,
          start_date: data.start_date,
          end_date: data.end_date,
          meal_preference: data.meal_preference,
          dietary_notes: data.dietary_notes || '',
          children_count: data.children_count || 0,
          every_other_day: data.every_other_day || false,
          skip_weekend: data.skip_weekend ?? true,
          creator_phone: data.creator_phone || '',
          created_by_name: data.created_by_name,
          created_by_email: data.created_by_email,
        })
      }
      setLoading(false)
    }
    load()
  }, [id])

  function update(field: string, value: string | boolean | number) {
    setForm(f => ({ ...f, [field]: value }))
  }

  function verify(e: React.FormEvent) {
    e.preventDefault()
    if (!birth) return
    if (verifyEmail.trim().toLowerCase() !== birth.created_by_email.toLowerCase()) {
      setVerifyError('כתובת האימייל אינה תואמת')
      return
    }
    setStep('edit')
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!birth) return
    setSaving(true)
    setSaveError('')

    const { error } = await supabase.from('births').update({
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
    }).eq('id', id)

    if (error) { setSaveError('שגיאה בשמירה, נסי שוב'); setSaving(false); return }

    // אם סוג הארוחה השתנה, עדכן שיבוצים קיימים שאינם תואמים
    if (form.meal_preference !== birth.meal_preference && form.meal_preference !== 'both') {
      const newType = form.meal_preference as 'lunch' | 'dinner'
      const { data: conflicting } = await supabase
        .from('meal_slots')
        .select('*')
        .eq('birth_id', id)
        .neq('meal_type', newType)

      if (conflicting && conflicting.length > 0) {
        await supabase
          .from('meal_slots')
          .update({ meal_type: newType })
          .eq('birth_id', id)
          .neq('meal_type', newType)

        // שליחת מייל לכל מי שהשיבוץ שלה שונה
        for (const slot of conflicting) {
          await fetch('/api/email/meal-type-change', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to: slot.volunteer_email,
              volunteerName: slot.volunteer_name,
              motherName: form.mother_name.trim(),
              date: slot.slot_date,
              newMealType: newType,
            }),
          })
        }
      }
    }

    router.push(`/birth/${id}`)
  }

  if (loading) return <div className="text-center py-16 text-gray-400">טוענת...</div>
  if (!birth) return <div className="text-center py-16 text-gray-400">האירוע לא נמצא</div>

  if (step === 'verify') {
    return (
      <div className="max-w-sm mx-auto mt-8">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">עריכת אירוע</h2>
        <p className="text-gray-500 mb-6">כדי לערוך את האירוע של <strong>{birth.mother_name}</strong>, אנא אמתי את האימייל שלך.</p>
        <form onSubmit={verify} className="space-y-4">
          <input type="email" required value={verifyEmail}
            onChange={e => setVerifyEmail(e.target.value)}
            placeholder="האימייל שלך" dir="ltr"
            className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-300"
          />
          {verifyError && <p className="text-red-600 text-sm">{verifyError}</p>}
          <button type="submit" className="w-full py-3 rounded-xl text-white font-semibold text-sm"
            style={{ background: 'var(--primary)' }}>
            המשך לעריכה
          </button>
        </form>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6">
        <button onClick={() => router.back()} className="text-sm text-gray-500 hover:text-gray-700">← חזרה</button>
        <h2 className="text-2xl font-bold text-gray-800 mt-2">עריכת אירוע</h2>
        <p className="text-gray-500 mt-1">{birth.mother_name}</p>
      </div>

      <form onSubmit={save} className="space-y-5">
        <div className="rounded-2xl p-5 border border-orange-100 space-y-4" style={{ background: 'white' }}>
          <h3 className="font-semibold text-gray-700">פרטי האמא</h3>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">שם האמא *</label>
            <input type="text" required value={form.mother_name}
              onChange={e => update('mother_name', e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              כמה ילדים אוכלים בבית? <span className="text-gray-400 font-normal">(לא חובה)</span>
            </label>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => update('children_count', Math.max(0, form.children_count - 1))}
                className="w-9 h-9 rounded-full border border-gray-200 text-lg text-gray-600 hover:border-orange-300 flex items-center justify-center">−</button>
              <span className="text-lg font-semibold w-8 text-center">{form.children_count}</span>
              <button type="button" onClick={() => update('children_count', form.children_count + 1)}
                className="w-9 h-9 rounded-full border border-gray-200 text-lg text-gray-600 hover:border-orange-300 flex items-center justify-center">+</button>
              <span className="text-sm text-gray-400">{form.children_count === 0 ? 'לא הוגדר' : `${form.children_count} ילדים`}</span>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              מגבלות תזונה / אלרגיות <span className="text-gray-400 font-normal">(לא חובה)</span>
            </label>
            <textarea value={form.dietary_notes} onChange={e => update('dietary_notes', e.target.value)}
              rows={2} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300 resize-none" />
          </div>
        </div>

        <div className="rounded-2xl p-5 border border-orange-100 space-y-4" style={{ background: 'white' }}>
          <h3 className="font-semibold text-gray-700">סוג ארוחות</h3>
          <div className="flex gap-3">
            {[
              { value: 'lunch', label: '🥗 צהריים בלבד' },
              { value: 'dinner', label: '🍽️ ערב בלבד' },
              { value: 'both', label: '🥗🍽️ צהריים או ערב' },
            ].map(opt => (
              <label key={opt.value} className="flex-1 cursor-pointer">
                <input type="radio" name="meal_preference" value={opt.value}
                  checked={form.meal_preference === opt.value}
                  onChange={e => update('meal_preference', e.target.value)} className="sr-only" />
                <div className={`text-center py-2.5 px-1 rounded-xl text-sm font-medium border-2 transition-colors ${
                  form.meal_preference === opt.value ? 'border-orange-400 text-orange-700' : 'border-gray-200 text-gray-500'
                }`} style={form.meal_preference === opt.value ? { background: 'var(--primary-light)' } : {}}>
                  {opt.label}
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-2xl p-5 border border-orange-100 space-y-4" style={{ background: 'white' }}>
          <h3 className="font-semibold text-gray-700">תאריכים והגדרות</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">מתאריך *</label>
              <input type="date" required value={form.start_date}
                onChange={e => update('start_date', e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">עד תאריך *</label>
              <input type="date" required value={form.end_date}
                onChange={e => update('end_date', e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300" />
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div onClick={() => update('skip_weekend', !form.skip_weekend)}
                className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 cursor-pointer ${form.skip_weekend ? 'bg-orange-400' : 'bg-gray-200'}`}>
                <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${form.skip_weekend ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </div>
              <p className="text-sm font-medium text-gray-700">לדלג על שישי ושבת</p>
            </div>
            <div className="flex items-center gap-3">
              <div onClick={() => update('every_other_day', !form.every_other_day)}
                className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 cursor-pointer ${form.every_other_day ? 'bg-orange-400' : 'bg-gray-200'}`}>
                <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${form.every_other_day ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </div>
              <p className="text-sm font-medium text-gray-700">ארוחה יום כן יום לא</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl p-5 border border-orange-100 space-y-4" style={{ background: 'white' }}>
          <h3 className="font-semibold text-gray-700">הפרטים שלך</h3>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">שם *</label>
            <input type="text" required value={form.created_by_name}
              onChange={e => update('created_by_name', e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">טלפון <span className="text-gray-400 font-normal">(לא חובה)</span></label>
            <input type="tel" value={form.creator_phone}
              onChange={e => update('creator_phone', e.target.value)} dir="ltr"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">אימייל *</label>
            <input type="email" required value={form.created_by_email}
              onChange={e => update('created_by_email', e.target.value)} dir="ltr"
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-orange-300" />
          </div>
        </div>

        {saveError && <div className="text-red-600 text-sm bg-red-50 rounded-xl px-4 py-3">{saveError}</div>}

        <button type="submit" disabled={saving}
          className="w-full py-3 rounded-xl text-white font-semibold text-base disabled:opacity-60"
          style={{ background: 'var(--primary)' }}>
          {saving ? 'שומרת...' : 'שמירת שינויים'}
        </button>
      </form>
    </div>
  )
}

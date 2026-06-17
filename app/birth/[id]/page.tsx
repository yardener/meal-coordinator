'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase, type Birth, type MealSlot } from '@/lib/supabase'
import {
  format, parseISO, startOfMonth, endOfMonth,
  startOfWeek, endOfWeek, isSameMonth, addMonths, subMonths,
  getDay, eachWeekOfInterval, eachDayOfInterval
} from 'date-fns'
import { he } from 'date-fns/locale'
import Link from 'next/link'

function getScheduledDays(birth: Birth, extraDates: string[] = []): string[] {
  const all = eachDayOfInterval({ start: parseISO(birth.start_date), end: parseISO(birth.end_date) })
  const result: string[] = []
  for (const day of all) {
    const dow = getDay(day) // 0=ראשון, 1=שני, ..., 5=שישי, 6=שבת
    if (birth.skip_weekend && (dow === 5 || dow === 6)) continue
    // עיגון לשבוע: ראשון=0, שלישי=2, חמישי=4 — ימי זוגיים פעילים
    if (birth.every_other_day && dow % 2 !== 0) continue
    result.push(format(day, 'yyyy-MM-dd'))
  }
  for (const d of extraDates) {
    if (!result.includes(d)) result.push(d)
  }
  return result.sort()
}

const DAY_LABELS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳']

function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 5000)
    return () => clearTimeout(t)
  }, [onClose])

  return (
    <div className="fixed bottom-6 right-0 left-0 flex justify-center z-50 px-4 pointer-events-none">
      <div className="rounded-2xl shadow-xl px-5 py-4 max-w-sm w-full text-sm font-medium text-white pointer-events-auto flex items-start gap-3"
        style={{ background: '#2d6a4f' }}>
        <span className="text-lg flex-shrink-0">✅</span>
        <span className="leading-snug flex-1">{message}</span>
        <button onClick={onClose} className="flex-shrink-0 opacity-70 hover:opacity-100 text-lg leading-none">×</button>
      </div>
    </div>
  )
}

export default function BirthPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [birth, setBirth] = useState<Birth | null>(null)
  const [slots, setSlots] = useState<MealSlot[]>([])
  const [blockedDates, setBlockedDates] = useState<Set<string>>(new Set())
  const [extraDates, setExtraDates] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [calMonth, setCalMonth] = useState(new Date())

  const [signupDate, setSignupDate] = useState<string | null>(null)
  const [signupMealType, setSignupMealType] = useState<'lunch' | 'dinner'>('lunch')
  const [signupName, setSignupName] = useState('')
  const [signupEmail, setSignupEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [toast, setToast] = useState('')

  const [cancelSlot, setCancelSlot] = useState<MealSlot | null>(null)
  const [cancelEmail, setCancelEmail] = useState('')
  const [cancelError, setCancelError] = useState('')
  const [cancelling, setCancelling] = useState(false)

  const [showManageVerify, setShowManageVerify] = useState(false)
  const [manageMode, setManageMode] = useState(false)
  const [manageEmail, setManageEmail] = useState('')
  const [manageEmailError, setManageEmailError] = useState('')
  const [newExtraDate, setNewExtraDate] = useState('')

  useEffect(() => {
    async function load() {
      const { data: b } = await supabase
        .from('births').select('*, community:communities(name)').eq('id', id).single()
      setBirth(b)
      if (b) setCalMonth(parseISO(b.start_date))
      const { data: s } = await supabase
        .from('meal_slots').select('*').eq('birth_id', id).order('slot_date', { ascending: true })
      setSlots(s || [])
      const { data: bd } = await supabase
        .from('blocked_dates').select('blocked_date').eq('birth_id', id)
      setBlockedDates(new Set((bd || []).map((r: { blocked_date: string }) => r.blocked_date)))
      const { data: ed } = await supabase
        .from('extra_dates').select('extra_date').eq('birth_id', id)
      setExtraDates((ed || []).map((r: { extra_date: string }) => r.extra_date))
      setLoading(false)
    }
    load()
  }, [id])

  const scheduledDays = birth ? getScheduledDays(birth, extraDates) : []
  const activeDays = new Set(scheduledDays.filter(d => !blockedDates.has(d)))

  async function signup(e: React.FormEvent) {
    e.preventDefault()
    if (!signupDate || !birth) return
    setSubmitting(true)
    setErrorMsg('')

    const mealType = birth.meal_preference === 'both' ? signupMealType :
      birth.meal_preference === 'lunch' ? 'lunch' : 'dinner'

    const dayAlreadyTaken = birth.meal_preference === 'both'
      ? slots.some(s => s.slot_date === signupDate)
      : slots.some(s => s.slot_date === signupDate && s.meal_type === mealType)

    if (dayAlreadyTaken) { setErrorMsg('משבצת זו כבר תפוסה, אנא בחרי תאריך אחר'); setSubmitting(false); return }

    const { data: newSlot, error } = await supabase
      .from('meal_slots')
      .insert({ birth_id: id, slot_date: signupDate, meal_type: mealType, volunteer_name: signupName.trim(), volunteer_email: signupEmail.trim(), reminder_sent: false, reminder_morning_sent: false })
      .select().single()

    if (error || !newSlot) { setErrorMsg('שגיאה בהרשמה, נסי שוב'); setSubmitting(false); return }

    await fetch('/api/email/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: signupEmail.trim(), volunteerName: signupName.trim(), motherName: birth.mother_name, date: signupDate, mealType }),
    })

    setSlots(prev => [...prev, newSlot])
    setSignupDate(null)
    setSignupName('')
    setSignupEmail('')
    setToast(`תודה ${signupName.trim()}! נרשמת בהצלחה. תישלח אליך תזכורת יום לפני ב-12:00 ובאותו הבוקר ב-9:00.`)
    setSubmitting(false)
  }

  async function handleCancel(e: React.FormEvent) {
    e.preventDefault()
    if (!cancelSlot) return
    setCancelling(true)
    setCancelError('')

    if (cancelEmail.trim().toLowerCase() !== cancelSlot.volunteer_email.toLowerCase()) {
      setCancelError('כתובת האימייל אינה תואמת')
      setCancelling(false)
      return
    }

    const { error } = await supabase.from('meal_slots').delete().eq('id', cancelSlot.id)
    if (error) { setCancelError('שגיאה בביטול, נסי שוב'); setCancelling(false); return }

    setSlots(prev => prev.filter(s => s.id !== cancelSlot.id))
    setCancelSlot(null)
    setCancelEmail('')
    setToast('ההשתבצות בוטלה בהצלחה.')
    setCancelling(false)
  }

  function verifyManage(e: React.FormEvent) {
    e.preventDefault()
    if (!birth) return
    if (manageEmail.trim().toLowerCase() !== birth.created_by_email.toLowerCase()) {
      setManageEmailError('כתובת האימייל אינה תואמת')
      return
    }
    setShowManageVerify(false)
    setManageMode(true)
  }

  async function toggleBlock(dateStr: string) {
    if (blockedDates.has(dateStr)) {
      await supabase.from('blocked_dates').delete().eq('birth_id', id).eq('blocked_date', dateStr)
      setBlockedDates(prev => { const s = new Set(prev); s.delete(dateStr); return s })
    } else {
      await supabase.from('blocked_dates').insert({ birth_id: id, blocked_date: dateStr })
      setBlockedDates(prev => new Set([...prev, dateStr]))
    }
  }

  async function addExtraDate() {
    if (!newExtraDate) return
    if (scheduledDays.includes(newExtraDate)) { setNewExtraDate(''); return }
    const { error } = await supabase.from('extra_dates').insert({ birth_id: id, extra_date: newExtraDate })
    if (!error) {
      setExtraDates(prev => [...prev, newExtraDate].sort())
      setNewExtraDate('')
    }
  }

  async function removeExtraDate(dateStr: string) {
    await supabase.from('extra_dates').delete().eq('birth_id', id).eq('extra_date', dateStr)
    setExtraDates(prev => prev.filter(d => d !== dateStr))
  }

  if (loading) return <div className="text-center py-16 text-gray-400">טוענת...</div>
  if (!birth) return <div className="text-center py-16 text-gray-400">האירוע לא נמצא</div>

  const mealTypes: ('lunch' | 'dinner')[] =
    birth.meal_preference === 'lunch' ? ['lunch'] :
    birth.meal_preference === 'dinner' ? ['dinner'] : ['lunch', 'dinner']

  function getDaySlot(date: string) { return slots.filter(s => s.slot_date === date) }
  function isDayBooked(date: string) {
    const daySlots = getDaySlot(date)
    if (!birth) return false
    if (birth.meal_preference === 'both') return daySlots.length > 0
    return mealTypes.every(t => daySlots.some(s => s.meal_type === t))
  }

  const prefLabel =
    birth.meal_preference === 'lunch' ? '🥗 צהריים' :
    birth.meal_preference === 'dinner' ? '🍽️ ערב' : '🥗🍽️ צהריים או ערב'

  const monthStart = startOfMonth(calMonth)
  const monthEnd = endOfMonth(calMonth)
  const calStart = startOfWeek(monthStart, { weekStartsOn: 0 })
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 0 })
  const weeks = eachWeekOfInterval({ start: calStart, end: calEnd }, { weekStartsOn: 0 })

  return (
    <div>
      {toast && <Toast message={toast} onClose={() => setToast('')} />}

      {/* כפתור שיתוף וואטסאפ צף */}
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`היי! 🍲 נפתח לוח שיבוץ לארוחות עבור ${birth.mother_name}.\nלהשתבצות לחצי כאן:\n${typeof window !== 'undefined' ? window.location.href : ''}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed left-4 bottom-6 z-40 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-lg text-white font-semibold text-sm transition-transform hover:scale-105 active:scale-95"
        style={{ background: '#25D366' }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
        שיתוף בוואטסאפ
      </a>

      <div className="rounded-2xl p-5 border border-orange-100 mb-6" style={{ background: 'white' }}>
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">{birth.mother_name}</h2>
            {birth.community && (
              <p className="text-gray-500 mt-1">📍 {(birth.community as { name: string }).name}</p>
            )}
          </div>
          <Link href={`/birth/${id}/edit`}
            className="text-sm text-gray-500 hover:text-gray-700 px-3 py-1 rounded-lg hover:bg-gray-50 transition-colors flex-shrink-0">
            ✏️ עריכה
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <span className="px-3 py-1 rounded-full" style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}>{prefLabel}</span>
          <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-600">
            📅 {format(parseISO(birth.start_date), 'd/M')} – {format(parseISO(birth.end_date), 'd/M/yyyy')}
          </span>
          {birth.children_count > 0 && <span className="px-3 py-1 rounded-full bg-yellow-50 text-yellow-700">👧 {birth.children_count} ילדים</span>}
          {birth.every_other_day && <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700">יום כן יום לא</span>}
          {birth.skip_weekend && <span className="px-3 py-1 rounded-full bg-purple-50 text-purple-700">ללא שישי-שבת</span>}
        </div>
        {birth.dietary_notes && (
          <div className="mt-3 text-sm text-amber-700 bg-amber-50 rounded-xl px-4 py-2">
            ⚠️ <strong>שימי לב:</strong> {birth.dietary_notes}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/birth/${id}/summary`}
            className="text-sm px-4 py-2 rounded-xl border-2 font-medium transition-colors inline-block"
            style={{ borderColor: 'var(--primary)', color: 'var(--primary)' }}>
            📋 סיכום ארוחות
          </Link>
          <button onClick={() => { setShowManageVerify(true); setManageEmail(''); setManageEmailError('') }}
            className="text-sm px-4 py-2 rounded-xl border-2 border-gray-200 text-gray-600 font-medium hover:border-gray-300 transition-colors">
            ⚙️ ניהול תאריכים
          </button>
        </div>
      </div>

      {/* לוח שנה */}
      <div className="rounded-2xl border border-orange-100 overflow-hidden mb-6" style={{ background: 'white' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <button onClick={() => setCalMonth(m => subMonths(m, 1))} className="text-gray-400 hover:text-gray-600 text-xl px-2">‹</button>
          <h3 className="font-semibold text-gray-800">{format(calMonth, 'MMMM yyyy', { locale: he })}</h3>
          <button onClick={() => setCalMonth(m => addMonths(m, 1))} className="text-gray-400 hover:text-gray-600 text-xl px-2">›</button>
        </div>
        <div className="grid grid-cols-7 border-b border-gray-100">
          {DAY_LABELS.map(d => <div key={d} className="text-center text-xs text-gray-400 py-2">{d}</div>)}
        </div>
        <div>
          {weeks.map((weekStart, wi) => {
            const weekDays = eachDayOfInterval({ start: weekStart, end: endOfWeek(weekStart, { weekStartsOn: 0 }) })
            return (
              <div key={wi} className="grid grid-cols-7 border-b border-gray-50 last:border-0">
                {weekDays.map((day, di) => {
                  const dateStr = format(day, 'yyyy-MM-dd')
                  const inMonth = isSameMonth(day, calMonth)
                  const isActive = activeDays.has(dateStr)
                  const isBlocked = blockedDates.has(dateStr)
                  const isBooked = isActive && isDayBooked(dateStr)
                  const isSelected = signupDate === dateStr
                  const isExtra = extraDates.includes(dateStr)
                  const daySlots = getDaySlot(dateStr)
                  const firstSlot = daySlots[0]
                  const firstName = firstSlot ? firstSlot.volunteer_name.split(' ')[0] : null
                  const mealIcon = firstSlot ? (firstSlot.meal_type === 'lunch' ? '🥗' : '🍽️') : null

                  return (
                    <div key={di}
                      onClick={() => {
                        if (!isActive || isBooked) return
                        setSignupDate(isSelected ? null : dateStr)
                        setSignupMealType(mealTypes[0])
                      }}
                      className={`min-h-[64px] p-1 flex flex-col items-center pt-1.5 ${isActive && !isBooked ? 'cursor-pointer' : 'cursor-default'}`}>
                      <span className={`w-7 h-7 flex items-center justify-center rounded-full text-xs font-medium flex-shrink-0 ${
                        !inMonth ? 'text-gray-200' :
                        isBlocked ? 'text-gray-300' :
                        isSelected ? 'text-white' :
                        isBooked ? 'text-gray-600' :
                        isActive ? 'text-gray-800' : 'text-gray-300'
                      }`} style={
                        isBlocked && inMonth ? { background: '#f9fafb', textDecoration: 'line-through' } :
                        isSelected ? { background: 'var(--primary)' } :
                        isBooked ? { background: '#dcfce7' } :
                        isActive ? { background: 'var(--primary-light)' } : {}
                      }>
                        {format(day, 'd')}
                      </span>
                      {isActive && inMonth && isBooked && firstName && (
                        <div className="mt-0.5 flex flex-col items-center">
                          <span className="text-green-700 leading-tight" style={{ fontSize: '9px' }}>{firstName}</span>
                          <span style={{ fontSize: '10px' }}>{mealIcon}</span>
                        </div>
                      )}
                      {isBlocked && inMonth && (
                        <span style={{ fontSize: '8px', color: '#d1d5db' }}>חסום</span>
                      )}
                      {isActive && inMonth && !isBooked && (
                        <div className="mt-1"><div className="w-1.5 h-1.5 rounded-full bg-orange-300" /></div>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
        <div className="flex gap-4 px-5 py-3 border-t border-gray-100 text-xs text-gray-500 flex-wrap">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-orange-300 inline-block" />פנוי</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-300 inline-block" />תפוס</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-gray-200 inline-block" />חסום</span>
        </div>
      </div>

      {/* ביטול השתבצות */}
      {slots.length > 0 && (
        <div className="rounded-2xl border border-orange-100 overflow-hidden mb-6" style={{ background: 'white' }}>
          <div className="px-5 py-3 border-b border-gray-100">
            <h3 className="font-semibold text-gray-700 text-sm">ביטול השתבצות</h3>
          </div>
          <div className="divide-y divide-gray-50">
            {slots.map(slot => (
              <div key={slot.id} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-800">{slot.volunteer_name}</p>
                  <p className="text-xs text-gray-500">
                    {format(parseISO(slot.slot_date), 'EEEE, d בMMMM', { locale: he })} •{' '}
                    {slot.meal_type === 'lunch' ? '🥗 צהריים' : '🍽️ ערב'}
                  </p>
                </div>
                <button onClick={() => { setCancelSlot(slot); setCancelEmail(''); setCancelError('') }}
                  className="text-xs text-red-400 hover:text-red-600 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-colors flex-shrink-0">
                  ביטול
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* פרטי יצירת קשר */}
      <div className="rounded-2xl p-5 border border-orange-100 mb-6 text-sm" style={{ background: 'white' }}>
        <p className="text-gray-500">לשאלות ופרטים נוספים לפנות ל:</p>
        <p className="font-semibold text-gray-800 mt-1">{birth.created_by_name}</p>
        {birth.creator_phone && (
          <a href={`tel:${birth.creator_phone}`} className="text-blue-600 mt-0.5 block" dir="ltr">{birth.creator_phone}</a>
        )}
        <a href={`mailto:${birth.created_by_email}`} className="text-blue-600 mt-0.5 block" dir="ltr">{birth.created_by_email}</a>
      </div>

      {/* פאנל השתבצות */}
      {signupDate && (
        <div className="fixed inset-0 bg-black/40 flex items-end z-50" onClick={() => setSignupDate(null)}>
          <div className="w-full rounded-t-3xl p-6" style={{ background: 'white' }} onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-800 mb-1">השתבצות לארוחה</h3>
            <p className="text-sm text-gray-500 mb-4">{format(parseISO(signupDate), 'EEEE, d בMMMM', { locale: he })}</p>
            {birth.meal_preference === 'both' && (
              <div className="mb-4">
                <p className="text-sm font-medium text-gray-700 mb-2">איזו ארוחה תכיני?</p>
                <div className="flex gap-3">
                  {(['lunch', 'dinner'] as const).map(t => (
                    <button key={t} type="button" onClick={() => setSignupMealType(t)}
                      className={`flex-1 py-2.5 rounded-xl text-sm font-medium border-2 transition-colors ${signupMealType === t ? 'border-orange-400 text-orange-700' : 'border-gray-200 text-gray-500'}`}
                      style={signupMealType === t ? { background: 'var(--primary-light)' } : {}}>
                      {t === 'lunch' ? '🥗 צהריים' : '🍽️ ערב'}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <form onSubmit={signup} className="space-y-3">
              <input type="text" required value={signupName} onChange={e => setSignupName(e.target.value)}
                placeholder="שמך המלא"
                className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-300" />
              <input type="email" required value={signupEmail} onChange={e => setSignupEmail(e.target.value)}
                placeholder="כתובת אימייל (לתזכורת)" dir="ltr"
                className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-300" />
              {errorMsg && <p className="text-red-600 text-sm">{errorMsg}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setSignupDate(null)}
                  className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-medium text-sm">ביטול</button>
                <button type="submit" disabled={submitting}
                  className="flex-1 py-3 rounded-xl text-white font-semibold text-sm disabled:opacity-60"
                  style={{ background: 'var(--primary)' }}>
                  {submitting ? 'שומרת...' : 'אישור השתבצות'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ביטול השתבצות - דיאלוג */}
      {cancelSlot && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4" onClick={() => setCancelSlot(null)}>
          <div className="w-full max-w-sm rounded-2xl p-6" style={{ background: 'white' }} onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-800 mb-1">ביטול השתבצות</h3>
            <p className="text-sm text-gray-500 mb-1">{cancelSlot.volunteer_name}</p>
            <p className="text-sm text-gray-500 mb-4">
              {format(parseISO(cancelSlot.slot_date), 'EEEE, d בMMMM', { locale: he })} •{' '}
              {cancelSlot.meal_type === 'lunch' ? 'צהריים' : 'ערב'}
            </p>
            <p className="text-sm text-gray-600 mb-3">אמתי את האימייל שלך כדי לבטל:</p>
            <form onSubmit={handleCancel} className="space-y-3">
              <input type="email" required value={cancelEmail} onChange={e => setCancelEmail(e.target.value)}
                placeholder="האימייל שלך" dir="ltr"
                className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-red-300" />
              {cancelError && <p className="text-red-600 text-sm">{cancelError}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setCancelSlot(null)}
                  className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-medium text-sm">חזרה</button>
                <button type="submit" disabled={cancelling}
                  className="flex-1 py-3 rounded-xl text-white font-semibold text-sm bg-red-500 disabled:opacity-60">
                  {cancelling ? 'מבטלת...' : 'ביטול השתבצות'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* אימות ניהול */}
      {showManageVerify && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4" onClick={() => setShowManageVerify(false)}>
          <div className="w-full max-w-sm rounded-2xl p-6" style={{ background: 'white' }} onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-800 mb-1">ניהול תאריכים</h3>
            <p className="text-sm text-gray-500 mb-4">אמתי את האימייל שלך</p>
            <form onSubmit={verifyManage} className="space-y-3">
              <input type="email" required value={manageEmail} onChange={e => setManageEmail(e.target.value)}
                placeholder="האימייל שלך" dir="ltr"
                className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-300" />
              {manageEmailError && <p className="text-red-600 text-sm">{manageEmailError}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setShowManageVerify(false)}
                  className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-medium text-sm">ביטול</button>
                <button type="submit" className="flex-1 py-3 rounded-xl text-white font-semibold text-sm" style={{ background: 'var(--primary)' }}>כניסה</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* פאנל ניהול תאריכים */}
      {manageMode && (
        <div className="fixed inset-0 bg-black/40 flex items-end z-50" onClick={() => setManageMode(false)}>
          <div className="w-full rounded-t-3xl max-h-[85vh] overflow-y-auto" style={{ background: 'white' }} onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 border-b border-gray-100 px-6 pt-6 pb-4" style={{ background: 'white' }}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-800">ניהול תאריכים</h3>
                  <p className="text-sm text-gray-500 mt-0.5">חסמי, פתחי, או הוסיפי תאריכים</p>
                </div>
                <button onClick={() => setManageMode(false)} className="text-gray-400 hover:text-gray-600 text-xl px-2">✕</button>
              </div>
            </div>

            <div className="px-6 py-4 border-b border-gray-100">
              <p className="text-sm font-medium text-gray-700 mb-1">➕ הוספת תאריך חריג</p>
              <p className="text-xs text-gray-400 mb-3">למשל: יום שלא נכלל בלוח המקורי</p>
              <div className="flex gap-2">
                <input type="date" value={newExtraDate} onChange={e => setNewExtraDate(e.target.value)}
                  className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-300" />
                <button onClick={addExtraDate} disabled={!newExtraDate}
                  className="px-4 py-2 rounded-xl text-white text-sm font-medium disabled:opacity-40"
                  style={{ background: 'var(--primary)' }}>הוסיפי</button>
              </div>
            </div>

            <div className="px-6 py-4 space-y-2">
              {scheduledDays.map(dateStr => {
                const isBlocked = blockedDates.has(dateStr)
                const isBooked = isDayBooked(dateStr)
                const isExtra = extraDates.includes(dateStr)
                const dayLabel = format(parseISO(dateStr), 'EEEE, d בMMMM', { locale: he })
                const slot = getDaySlot(dateStr)[0]

                return (
                  <div key={dateStr}
                    className={`flex items-center justify-between rounded-xl px-4 py-3 border ${
                      isBlocked ? 'border-gray-200 bg-gray-50' :
                      isBooked ? 'border-green-100 bg-green-50' :
                      isExtra ? 'border-yellow-200 bg-yellow-50' :
                      'border-orange-100 bg-white'
                    }`}>
                    <div>
                      <p className={`text-sm font-medium ${isBlocked ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
                        {dayLabel}
                        {isExtra && <span className="text-xs text-yellow-600 mr-2 font-normal"> · נוסף ידנית</span>}
                      </p>
                      {isBooked && slot && (
                        <p className="text-xs text-green-600 mt-0.5">✓ {slot.volunteer_name} • {slot.meal_type === 'lunch' ? 'צהריים' : 'ערב'}</p>
                      )}
                      {isBlocked && <p className="text-xs text-gray-400 mt-0.5">חסום</p>}
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      {isExtra && !isBooked && (
                        <button onClick={() => removeExtraDate(dateStr)}
                          className="text-xs px-3 py-1.5 rounded-lg font-medium bg-red-50 text-red-500 hover:bg-red-100 transition-colors">
                          הסר
                        </button>
                      )}
                      {!isBooked && !isExtra && (
                        <button onClick={() => toggleBlock(dateStr)}
                          className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-colors ${
                            isBlocked ? 'bg-orange-100 text-orange-700 hover:bg-orange-200' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}>
                          {isBlocked ? 'פתח תאריך' : 'חסם תאריך'}
                        </button>
                      )}
                      {isBooked && <span className="text-xs text-green-600">תפוס</span>}
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="px-6 pb-6">
              <button onClick={() => setManageMode(false)}
                className="w-full py-3 rounded-xl text-white font-semibold text-sm"
                style={{ background: 'var(--primary)' }}>
                סיום
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

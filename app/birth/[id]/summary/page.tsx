'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { supabase, type Birth, type MealSlot } from '@/lib/supabase'
import { format, parseISO } from 'date-fns'
import { he } from 'date-fns/locale'
import Link from 'next/link'

export default function SummaryPage() {
  const { id } = useParams<{ id: string }>()
  const [birth, setBirth] = useState<Birth | null>(null)
  const [slots, setSlots] = useState<MealSlot[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { data: b } = await supabase.from('births').select('*, community:communities(name)').eq('id', id).single()
      setBirth(b)
      const { data: s } = await supabase.from('meal_slots').select('*').eq('birth_id', id).order('slot_date', { ascending: true })
      setSlots(s || [])
      setLoading(false)
    }
    load()
  }, [id])

  if (loading) return <div className="text-center py-16 text-gray-400">טוענת...</div>
  if (!birth) return <div className="text-center py-16 text-gray-400">האירוע לא נמצא</div>

  const mealLabel = (type: string) => type === 'lunch' ? 'צהריים' : 'ערב'

  return (
    <div>
      <div className="mb-6">
        <Link href={`/birth/${id}`} className="text-sm text-gray-500 hover:text-gray-700">← חזרה לאירוע</Link>
        <h2 className="text-2xl font-bold text-gray-800 mt-2">סיכום ארוחות</h2>
        <p className="text-gray-500 mt-1">{birth.mother_name}</p>
      </div>

      {slots.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-4xl mb-3">🍽️</div>
          <p className="text-gray-500">עדיין אין השתבצויות</p>
        </div>
      ) : (
        <div className="space-y-3">
          {slots.map(slot => (
            <div key={slot.id}
              className="rounded-2xl p-4 border border-orange-100 flex items-center justify-between"
              style={{ background: 'white' }}>
              <div>
                <p className="font-semibold text-gray-800">{slot.volunteer_name}</p>
                <p className="text-sm text-gray-500 mt-0.5">
                  {format(parseISO(slot.slot_date), 'EEEE, d בMMMM', { locale: he })}
                </p>
              </div>
              <span className="text-sm px-3 py-1 rounded-full font-medium"
                style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}>
                {slot.meal_type === 'lunch' ? '🥗' : '🍽️'} {mealLabel(slot.meal_type)}
              </span>
            </div>
          ))}

          <div className="rounded-2xl p-4 border border-green-100 bg-green-50 text-center mt-4">
            <p className="text-green-800 font-medium">{slots.length} ארוחות נקבעו עד כה ❤️</p>
          </div>
        </div>
      )}
    </div>
  )
}

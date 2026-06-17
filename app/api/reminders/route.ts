import { createClient } from '@supabase/supabase-js'
import { transporter, FROM } from '@/lib/mailer'
import { format, parseISO, addDays } from 'date-fns'
import { he } from 'date-fns/locale'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  if (searchParams.get('secret') !== process.env.CRON_SECRET) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const type = searchParams.get('type') || 'evening'

  const targetDate = type === 'morning'
    ? format(new Date(), 'yyyy-MM-dd')
    : format(addDays(new Date(), 1), 'yyyy-MM-dd')

  const { data: slots } = await supabase
    .from('meal_slots')
    .select('*, birth:births(mother_name, dietary_notes)')
    .eq('slot_date', targetDate)
    .eq(type === 'morning' ? 'reminder_morning_sent' : 'reminder_sent', false)

  if (!slots || slots.length === 0) return Response.json({ sent: 0 })

  let sent = 0
  for (const slot of slots) {
    const birth = slot.birth as { mother_name: string; dietary_notes: string }
    const dateLabel = format(parseISO(slot.slot_date), 'EEEE, d בMMMM', { locale: he })
    const mealLabel = slot.meal_type === 'lunch' ? 'צהריים' : 'ערב'
    const timeNote = type === 'morning' ? 'היום' : 'מחר'
    const subject = type === 'morning'
      ? `⏰ תזכורת בוקר: היום את מכינה ארוחה ${mealLabel} עבור ${birth.mother_name}`
      : `🍲 תזכורת: מחר את מכינה ארוחה ${mealLabel} עבור ${birth.mother_name}`

    await transporter.sendMail({
      from: FROM,
      to: slot.volunteer_email,
      subject,
      html: `
        <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #2d2015;">
          <h2 style="color: #c2815a;">${type === 'morning' ? '⏰ תזכורת בוקר!' : '🍲 תזכורת לארוחה'}</h2>
          <p>שלום ${slot.volunteer_name},</p>
          <p><strong>${timeNote}</strong> את מכינה ארוחה עבור <strong>${birth.mother_name}</strong>!</p>
          <div style="background: #fdf8f4; border-radius: 12px; padding: 16px; margin: 20px 0;">
            <p style="margin: 0;">📅 <strong>${dateLabel}</strong></p>
            <p style="margin: 8px 0 0;">🍴 ארוחת <strong>${mealLabel}</strong></p>
            ${birth.dietary_notes ? `<p style="margin: 8px 0 0; color: #b45309;">⚠️ שימי לב: ${birth.dietary_notes}</p>` : ''}
          </div>
          <p style="color: #888; font-size: 13px;">תודה רבה! ❤️</p>
        </div>
      `,
    })

    await supabase.from('meal_slots').update(
      type === 'morning' ? { reminder_morning_sent: true } : { reminder_sent: true }
    ).eq('id', slot.id)

    sent++
  }

  return Response.json({ sent, type, targetDate })
}

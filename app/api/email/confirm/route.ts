import { transporter, FROM } from '@/lib/mailer'
import { format, parseISO } from 'date-fns'
import { he } from 'date-fns/locale'

export async function POST(req: Request) {
  const { to, volunteerName, motherName, date, mealType } = await req.json()

  const dateLabel = format(parseISO(date), 'EEEE, d בMMMM yyyy', { locale: he })
  const mealLabel = mealType === 'lunch' ? 'צהריים' : 'ערב'

  await transporter.sendMail({
    from: FROM,
    to,
    subject: `אישור השתבצות – ארוחה ${mealLabel} עבור ${motherName}`,
    html: `
      <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #2d2015;">
        <h2 style="color: #c2815a;">שלום ${volunteerName}! 🍲</h2>
        <p>נרשמת בהצלחה להכנת ארוחה עבור <strong>${motherName}</strong>.</p>
        <div style="background: #fdf8f4; border-radius: 12px; padding: 16px; margin: 20px 0;">
          <p style="margin: 0; font-size: 15px;">📅 <strong>${dateLabel}</strong></p>
          <p style="margin: 8px 0 0; font-size: 15px;">🍴 ארוחת <strong>${mealLabel}</strong></p>
        </div>
        <p style="color: #666;">תישלח אליך תזכורת נוספת יום לפני.</p>
        <p style="color: #888; font-size: 13px;">תודה שאת חלק מהקהילה ❤️</p>
      </div>
    `,
  })

  return Response.json({ ok: true })
}

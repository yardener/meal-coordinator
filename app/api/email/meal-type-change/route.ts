import { transporter, FROM } from '@/lib/mailer'
import { format, parseISO } from 'date-fns'
import { he } from 'date-fns/locale'

export async function POST(req: Request) {
  const { to, volunteerName, motherName, date, newMealType } = await req.json()

  const dateLabel = format(parseISO(date), 'EEEE, d בMMMM yyyy', { locale: he })
  const mealLabel = newMealType === 'lunch' ? 'צהריים' : 'ערב'

  await transporter.sendMail({
    from: FROM,
    to,
    subject: `עדכון שיבוץ – ארוחת ${mealLabel} עבור ${motherName}`,
    html: `
      <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #2d2015;">
        <h2 style="color: #c2815a;">שלום ${volunteerName},</h2>
        <p>רצינו לעדכן אותך שחל שינוי בפרטי האירוע עבור <strong>${motherName}</strong>.</p>
        <div style="background: #fef3c7; border-radius: 12px; padding: 16px; margin: 20px 0; border-right: 4px solid #f59e0b;">
          <p style="margin: 0; font-weight: bold; color: #92400e;">⚠️ שים לב לשינוי:</p>
          <p style="margin: 8px 0 0; font-size: 15px;">📅 <strong>${dateLabel}</strong></p>
          <p style="margin: 8px 0 0; font-size: 15px;">סוג הארוחה עודכן ל: <strong>ארוחת ${mealLabel}</strong></p>
        </div>
        <p style="color: #666;">השיבוץ שלך עודכן בהתאם. אין צורך לפעולה נוספת.</p>
        <p style="color: #888; font-size: 13px;">תודה שאת חלק מהקהילה ❤️</p>
      </div>
    `,
  })

  return Response.json({ ok: true })
}

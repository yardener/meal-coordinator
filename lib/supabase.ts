import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type MealPreference = 'lunch' | 'dinner' | 'both'

export interface Community {
  id: string
  name: string
  created_at: string
}

export interface Birth {
  id: string
  community_id: string
  mother_name: string
  start_date: string
  end_date: string
  meal_preference: MealPreference
  dietary_notes: string
  every_other_day: boolean
  skip_weekend: boolean
  children_count: number
  creator_phone: string
  created_by_name: string
  created_by_email: string
  created_at: string
  community?: Community
}

export interface MealSlot {
  id: string
  birth_id: string
  slot_date: string
  meal_type: 'lunch' | 'dinner'
  volunteer_name: string
  volunteer_email: string
  reminder_sent: boolean
  reminder_morning_sent: boolean
  created_at: string
}

export interface BlockedDate {
  id: string
  birth_id: string
  blocked_date: string
}

export interface ExtraDate {
  id: string
  birth_id: string
  extra_date: string
}

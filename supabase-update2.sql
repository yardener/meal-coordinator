-- הרצי את זה ב-SQL Editor של Supabase
alter table births add column if not exists children_count int default 0;
alter table births add column if not exists start_parity int default 0;
alter table births add column if not exists creator_phone text default '';
alter table meal_slots add column if not exists reminder_morning_sent boolean default false;

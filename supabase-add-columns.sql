-- הרצי את זה ב-SQL Editor של Supabase להוספת השדות החדשים
alter table births add column if not exists every_other_day boolean default false;
alter table births add column if not exists skip_weekend boolean default true;

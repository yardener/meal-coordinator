-- טבלת תאריכים חסומים
create table if not exists blocked_dates (
  id uuid primary key default gen_random_uuid(),
  birth_id uuid references births(id) on delete cascade,
  blocked_date date not null,
  unique(birth_id, blocked_date)
);
alter table blocked_dates enable row level security;
create policy "anyone can read blocked_dates" on blocked_dates for select using (true);
create policy "anyone can insert blocked_dates" on blocked_dates for insert with check (true);
create policy "anyone can delete blocked_dates" on blocked_dates for delete using (true);

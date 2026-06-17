-- טבלת תאריכים נוספים (שהוסיפה יוצרת האירוע ידנית)
create table if not exists extra_dates (
  id uuid default gen_random_uuid() primary key,
  birth_id uuid references births(id) on delete cascade not null,
  extra_date date not null,
  unique(birth_id, extra_date)
);

alter table extra_dates enable row level security;

create policy "anyone can select extra_dates" on extra_dates for select using (true);
create policy "anyone can insert extra_dates" on extra_dates for insert with check (true);
create policy "anyone can delete extra_dates" on extra_dates for delete using (true);

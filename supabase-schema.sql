-- הרצי את הקוד הזה ב-Supabase SQL Editor

create table if not exists communities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz default now()
);

create table if not exists births (
  id uuid primary key default gen_random_uuid(),
  community_id uuid references communities(id),
  mother_name text not null,
  start_date date not null,
  end_date date not null,
  meal_preference text not null check (meal_preference in ('lunch', 'dinner', 'both')),
  dietary_notes text default '',
  created_by_name text not null,
  created_by_email text not null,
  created_at timestamptz default now()
);

create table if not exists meal_slots (
  id uuid primary key default gen_random_uuid(),
  birth_id uuid references births(id) on delete cascade,
  slot_date date not null,
  meal_type text not null check (meal_type in ('lunch', 'dinner')),
  volunteer_name text not null,
  volunteer_email text not null,
  reminder_sent boolean default false,
  created_at timestamptz default now(),
  unique(birth_id, slot_date, meal_type)
);

-- אפשר גישה ציבורית (ללא התחברות)
alter table communities enable row level security;
alter table births enable row level security;
alter table meal_slots enable row level security;

create policy "anyone can read communities" on communities for select using (true);
create policy "anyone can insert communities" on communities for insert with check (true);

create policy "anyone can read births" on births for select using (true);
create policy "anyone can insert births" on births for insert with check (true);

create policy "anyone can read meal_slots" on meal_slots for select using (true);
create policy "anyone can insert meal_slots" on meal_slots for insert with check (true);
create policy "anyone can update meal_slots" on meal_slots for update using (true);

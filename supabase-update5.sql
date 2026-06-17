-- תיקון מדיניות עדכון
drop policy if exists "anyone can update births" on births;
create policy "anyone can update births" on births for update using (true) with check (true);

-- הרשאות עדכון חסרות
create policy "anyone can update births" on births for update using (true);
create policy "anyone can update meal_slots" on meal_slots for update using (true);

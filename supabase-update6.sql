-- הוספת slug לקהילות
alter table communities add column if not exists slug text;

-- מילוי slug לקהילות קיימות (שם בלואר קייס, רווחים למקפים)
update communities set slug = lower(replace(replace(name, ' ', '-'), '/', '-')) where slug is null;

-- אילוץ ייחודיות
alter table communities add constraint communities_slug_unique unique (slug);

-- ווידוא שכל קהילה חדשה תקבל slug
alter table communities alter column slug set not null;

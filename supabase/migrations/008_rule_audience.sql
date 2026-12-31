-- Who an automation rule messages: contacts whose language matches the template ('language'),
-- or every opted-in contact ('all', for templates that carry both English and Kannada).
alter table public.gfk_automation_rules
  add column if not exists audience text not null default 'language' check (audience in ('language','all'));

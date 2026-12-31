-- Exact Meta template language code (e.g. en_US, en, kn). Null falls back to campaign language.
alter table public.gfk_campaigns add column if not exists template_language_code text check (template_language_code ~ '^[a-z]{2,3}(_[A-Z]{2})?$');
notify pgrst, 'reload schema';

-- Template parameters for campaigns (additive, safe to re-run)
alter table public.gfk_campaigns add column if not exists template_params jsonb not null default '[]'::jsonb;
alter table public.gfk_campaigns add column if not exists media_type text check (media_type in ('image','video','document'));

-- Birthdays, membership expiry and automation rules.
alter table public.gfk_contacts add column if not exists birth_date date;
alter table public.gfk_contacts add column if not exists membership_expires_on date;

create table if not exists public.gfk_automation_rules (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 3 and 80),
  kind text not null check (kind in ('birthday','renewal')),
  template_name text not null,
  template_language_code text not null,
  language text not null check (language in ('en','kn')),
  template_params jsonb not null default '[]'::jsonb,
  days_before integer not null default 0 check (days_before between 0 and 60),
  enabled boolean not null default false,
  last_run_at timestamptz,
  last_result text,
  created_at timestamptz not null default now()
);
-- One row per contact per occasion: the unique key is what stops a person being messaged twice.
create table if not exists public.gfk_automation_runs (
  rule_id uuid not null references public.gfk_automation_rules(id) on delete cascade,
  contact_id uuid not null references public.gfk_contacts(id) on delete cascade,
  run_key text not null,
  campaign_id uuid references public.gfk_campaigns(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (rule_id, contact_id, run_key)
);
alter table public.gfk_automation_rules enable row level security;
alter table public.gfk_automation_runs enable row level security;
drop policy if exists "owner reads own rules" on public.gfk_automation_rules;
create policy "owner reads own rules" on public.gfk_automation_rules for select to authenticated using (owner_id = auth.uid());
notify pgrst, 'reload schema';

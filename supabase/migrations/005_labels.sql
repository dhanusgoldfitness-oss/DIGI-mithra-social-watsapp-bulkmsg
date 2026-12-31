-- Contact groups and tags. Both are labels on contacts; kind tells them apart.
create table if not exists public.gfk_labels (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null check (kind in ('group','tag')),
  created_at timestamptz not null default now(),
  unique (owner_id, kind, name)
);
create table if not exists public.gfk_contact_labels (
  label_id uuid not null references public.gfk_labels(id) on delete cascade,
  contact_id uuid not null references public.gfk_contacts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (label_id, contact_id)
);
create index if not exists gfk_contact_labels_contact_idx on public.gfk_contact_labels(contact_id);
alter table public.gfk_labels enable row level security;
alter table public.gfk_contact_labels enable row level security;
drop policy if exists "owner reads own labels" on public.gfk_labels;
create policy "owner reads own labels" on public.gfk_labels for select to authenticated using (owner_id = auth.uid());
notify pgrst, 'reload schema';

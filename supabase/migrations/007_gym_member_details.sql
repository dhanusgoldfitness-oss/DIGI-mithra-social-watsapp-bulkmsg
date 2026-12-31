-- Gym member ID and package details on each contact.
alter table public.gfk_contacts add column if not exists gym_member_id text;
alter table public.gfk_contacts add column if not exists plan_name text;
alter table public.gfk_contacts add column if not exists plan_amount numeric(12,2);
alter table public.gfk_contacts add column if not exists paid_amount numeric(12,2);
alter table public.gfk_contacts add column if not exists pending_amount numeric(12,2);
alter table public.gfk_contacts add column if not exists purchase_date date;
create index if not exists gfk_contacts_gym_member_id_idx on public.gfk_contacts (owner_id, gym_member_id);

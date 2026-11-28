create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  goal_amount numeric(12,2) not null check (goal_amount > 0),
  raised_amount numeric(12,2) not null default 0 check (raised_amount >= 0),
  status text not null default 'active' check (status in ('active', 'closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  donor_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

alter table public.campaigns enable row level security;
alter table public.donations enable row level security;

create policy "Campaigns are publicly readable"
  on public.campaigns for select using (true);

create policy "Owners create campaigns"
  on public.campaigns for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "Owners update campaigns"
  on public.campaigns for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Donors read their donations"
  on public.donations for select to authenticated
  using ((select auth.uid()) = donor_id);

create policy "Donors create donations"
  on public.donations for insert to authenticated
  with check ((select auth.uid()) = donor_id);

create or replace function public.add_donation_to_campaign()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.campaigns
  set raised_amount = raised_amount + new.amount
  where id = new.campaign_id;

  return new;
end;
$$;

create or replace trigger donations_add_to_campaign
after insert on public.donations
for each row execute function public.add_donation_to_campaign();

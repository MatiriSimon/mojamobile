alter table public.campaigns
  add column if not exists cover_image_url text,
  add column if not exists end_date date;

alter table public.donations
  alter column donor_id drop not null,
  add column if not exists donor_name text,
  add column if not exists campaign_title text,
  add column if not exists currency text not null default 'KES',
  add column if not exists gateway text,
  add column if not exists payment_status text not null default 'pending',
  add column if not exists email text,
  add column if not exists phone_number text,
  add column if not exists message text,
  add column if not exists gateway_transaction_id text,
  add column if not exists checkout_request_id text,
  add column if not exists mpesa_receipt text,
  add column if not exists idempotency_key text,
  add column if not exists payment_url text;

alter table public.donations
  drop constraint if exists donations_payment_status_check,
  add constraint donations_payment_status_check
    check (payment_status in ('pending', 'successful', 'failed'));

alter table public.donations
  drop constraint if exists donations_gateway_check,
  add constraint donations_gateway_check
    check (gateway is null or gateway in ('mpesa', 'paystack'));

create unique index if not exists donations_idempotency_key_idx
  on public.donations (idempotency_key) where idempotency_key is not null;

drop policy if exists "Donors read their donations" on public.donations;
drop policy if exists "Donors create donations" on public.donations;
drop policy if exists "Public can read completed donations" on public.donations;

drop trigger if exists donations_add_to_campaign on public.donations;

create or replace function public.add_donation_to_campaign()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.payment_status = 'successful'
    and (tg_op = 'INSERT' or old.payment_status is distinct from 'successful') then
    update public.campaigns
    set raised_amount = raised_amount + new.amount
    where id = new.campaign_id;
  end if;
  return new;
end;
$$;

create trigger donations_add_to_campaign
after insert or update on public.donations
for each row execute function public.add_donation_to_campaign();

update public.campaigns set raised_amount = 0;

create or replace function public.campaign_support_summary(p_campaign_id uuid)
returns table(total_amount numeric, donor_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(d.amount), 0), count(*)
  from public.donations d
  where d.campaign_id = p_campaign_id
    and d.payment_status = 'successful';
$$;

grant execute on function public.campaign_support_summary(uuid) to anon, authenticated;

create or replace function public.campaign_recent_supporters(
  p_campaign_id uuid,
  p_limit integer default 5,
  p_offset integer default 0
)
returns table(id uuid, donor_name text, amount numeric, currency text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.donor_name, d.amount, d.currency, d.created_at
  from public.donations d
  where d.campaign_id = p_campaign_id
    and d.payment_status = 'successful'
  order by d.created_at desc, d.id desc
  limit greatest(1, least(coalesce(p_limit, 5), 5))
  offset greatest(coalesce(p_offset, 0), 0);
$$;

grant execute on function public.campaign_recent_supporters(uuid, integer, integer) to anon, authenticated;

create index if not exists campaigns_active_raised_idx
  on public.campaigns (raised_amount desc) where status = 'active';

create index if not exists campaigns_owner_created_idx
  on public.campaigns (owner_id, created_at desc);

create index if not exists donations_completed_recent_idx
  on public.donations (campaign_id, created_at desc) where payment_status = 'successful';

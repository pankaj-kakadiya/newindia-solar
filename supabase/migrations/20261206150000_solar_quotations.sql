-- Rooftop solar quotation builder (Admin → Surya Ghar → Quotations).
-- Each quotation keeps its full configuration in `data` (customer, panels, price, terms) plus summary
-- columns for the list. Numbers run per financial year: NIS/RTS/2026-27/006, 007, … continuing after
-- the five quotations already sent by hand. Same "campaigns" permission as the rest of Surya Ghar.

create table if not exists public.solar_quotations(
  id uuid primary key default gen_random_uuid(),
  quote_no text not null unique check(quote_no ~ '^NIS/RTS/[0-9]{4}-[0-9]{2}/[0-9]{3,}$'),
  template text not null check(template in('retail','village','society')),
  lang text not null default 'en' check(lang in('en','gu')),
  status text not null default 'draft' check(status in('draft','sent','accepted','lost')),
  quote_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  valid_until date not null,
  customer_name text check(customer_name is null or length(customer_name)<=200),
  mobile text check(mobile is null or mobile ~ '^[0-9]{10}$'),
  place text check(place is null or length(place)<=200),
  kwp numeric(8,3) not null default 0 check(kwp>=0 and kwp<=1000),
  price numeric(14,2) not null default 0 check(price>=0),
  subsidy numeric(14,2) not null default 0 check(subsidy>=0),
  net numeric(14,2) not null default 0,
  data jsonb not null check(jsonb_typeof(data)='object'),
  lead_id uuid references public.campaign_leads(id) on delete set null,
  label text generated always as (quote_no || coalesce(' · ' || customer_name, '')) stored,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(valid_until>=quote_date)
);
create index if not exists solar_quotations_date on public.solar_quotations(quote_date desc,quote_no desc);
create index if not exists solar_quotations_lead on public.solar_quotations(lead_id) where lead_id is not null;

drop trigger if exists solar_quotations_touch on public.solar_quotations;
create trigger solar_quotations_touch before update on public.solar_quotations for each row execute function public.campaign_touch_updated_at();

-- Quotation numbers: one counter per financial year.
create table if not exists public.solar_quotation_counters(
  fy text primary key check(fy ~ '^[0-9]{4}-[0-9]{2}$'),
  last_no integer not null default 0 check(last_no>=0)
);
-- NIS/RTS/2026-27/001…005 were issued before the builder existed.
insert into public.solar_quotation_counters(fy,last_no) values('2026-27',5) on conflict(fy) do update set last_no=greatest(public.solar_quotation_counters.last_no,excluded.last_no);

create or replace function public.next_solar_quotation_no(p_date date default null)
returns text language plpgsql security definer set search_path=''
as $$
declare v_date date:=coalesce(p_date,(now() at time zone 'Asia/Kolkata')::date); v_start int; v_fy text; v_no int;
begin
  if not public.has_admin_permission('campaigns','create') then
    raise exception 'You do not have permission to create quotations' using errcode='42501';
  end if;
  v_start:=case when extract(month from v_date)>=4 then extract(year from v_date)::int else extract(year from v_date)::int-1 end;
  v_fy:=v_start::text||'-'||lpad(((v_start+1)%100)::text,2,'0');
  insert into public.solar_quotation_counters as c(fy,last_no) values(v_fy,1)
    on conflict(fy) do update set last_no=c.last_no+1
    returning last_no into v_no;
  -- Never hand out a number that already exists (e.g. typed in by hand).
  while exists(select 1 from public.solar_quotations where quote_no='NIS/RTS/'||v_fy||'/'||lpad(v_no::text,3,'0')) loop
    update public.solar_quotation_counters set last_no=last_no+1 where fy=v_fy returning last_no into v_no;
  end loop;
  return 'NIS/RTS/'||v_fy||'/'||lpad(v_no::text,3,'0');
end;
$$;
revoke all on function public.next_solar_quotation_no(date) from public,anon;
grant execute on function public.next_solar_quotation_no(date) to authenticated;

alter table public.solar_quotations enable row level security;
alter table public.solar_quotation_counters enable row level security;
revoke all on public.solar_quotations from anon,public;
revoke all on public.solar_quotation_counters from anon,public,authenticated;
grant select,insert,update,delete on public.solar_quotations to authenticated;
drop policy if exists solar_quotations_view on public.solar_quotations;
drop policy if exists solar_quotations_create on public.solar_quotations;
drop policy if exists solar_quotations_edit on public.solar_quotations;
drop policy if exists solar_quotations_delete on public.solar_quotations;
create policy solar_quotations_view on public.solar_quotations for select to authenticated using(public.has_admin_permission('campaigns','view'));
create policy solar_quotations_create on public.solar_quotations for insert to authenticated with check(public.has_admin_permission('campaigns','create'));
create policy solar_quotations_edit on public.solar_quotations for update to authenticated using(public.has_admin_permission('campaigns','edit')) with check(public.has_admin_permission('campaigns','edit'));
create policy solar_quotations_delete on public.solar_quotations for delete to authenticated using(public.has_admin_permission('campaigns','delete'));

-- Changes go to the admin activity log, like the other campaign records.
do $$
begin
  if to_regprocedure('nis_security.log_row_change()') is not null then
    drop trigger if exists solar_quotations_activity on public.solar_quotations;
    create trigger solar_quotations_activity after insert or update or delete on public.solar_quotations
      for each row execute function nis_security.log_row_change('campaigns');
  end if;
end $$;

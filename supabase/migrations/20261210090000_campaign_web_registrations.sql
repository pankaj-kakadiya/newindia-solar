-- Saurashtra Solar Abhiyan: public website registrations (village camp requests + individual homes).
-- Visitors never read or write the table directly: they call submit_campaign_registration(), which
-- validates the input, limits repeat submissions and returns only an id. Staff with the `campaigns`
-- permission see and work the registrations in Admin → Surya Ghar Campaign → Website registrations.

create table if not exists public.campaign_web_registrations(
  id uuid primary key default gen_random_uuid(),
  reg_type text not null check(reg_type in('village','home')),
  full_name text not null check(length(trim(full_name)) between 2 and 120),
  mobile text not null check(mobile ~ '^[6-9][0-9]{9}$'),
  village text not null check(length(trim(village)) between 1 and 120),
  taluka text check(taluka is null or length(taluka)<=120),
  district text not null check(length(trim(district)) between 1 and 60),
  role text check(role is null or length(role)<=40),
  homes_estimate text check(homes_estimate is null or length(homes_estimate)<=20),
  bill_band text check(bill_band is null or length(bill_band)<=30),
  monthly_bill integer check(monthly_bill is null or monthly_bill between 0 and 1000000),
  system_kw numeric(5,2) check(system_kw is null or (system_kw>0 and system_kw<=10)),
  category text not null default 'general' check(category in('general','sc','st')),
  consent boolean not null default false,
  source text not null default 'website' check(length(source)<=40),
  utm jsonb not null default '{}'::jsonb check(jsonb_typeof(utm)='object'),
  page text check(page is null or length(page)<=200),
  status text not null default 'new' check(status in('new','contacted','camp_planned','converted','not_interested','duplicate','spam')),
  lead_id uuid references public.campaign_leads(id) on delete set null,
  camp_id uuid references public.campaign_camps(id) on delete set null,
  assigned_to uuid references public.profiles(id) on delete set null,
  notes text,
  contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists campaign_web_reg_created on public.campaign_web_registrations(created_at desc);
create index if not exists campaign_web_reg_status on public.campaign_web_registrations(status,district);
create index if not exists campaign_web_reg_mobile on public.campaign_web_registrations(mobile,created_at desc);

alter table public.campaign_web_registrations enable row level security;
revoke all on public.campaign_web_registrations from anon;
grant select,update,delete on public.campaign_web_registrations to authenticated;

drop policy if exists campaign_web_reg_view on public.campaign_web_registrations;
drop policy if exists campaign_web_reg_edit on public.campaign_web_registrations;
drop policy if exists campaign_web_reg_delete on public.campaign_web_registrations;
create policy campaign_web_reg_view on public.campaign_web_registrations for select to authenticated using(public.has_admin_permission('campaigns','view'));
create policy campaign_web_reg_edit on public.campaign_web_registrations for update to authenticated using(public.has_admin_permission('campaigns','edit')) with check(public.has_admin_permission('campaigns','edit'));
create policy campaign_web_reg_delete on public.campaign_web_registrations for delete to authenticated using(public.has_admin_permission('campaigns','delete'));

create or replace function public.campaign_web_reg_touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at:=now(); return new; end $$;
drop trigger if exists campaign_web_reg_touch on public.campaign_web_registrations;
create trigger campaign_web_reg_touch before update on public.campaign_web_registrations for each row execute function public.campaign_web_reg_touch();

-- Public entry point. Returns {ok, id, duplicate} or raises a short error code.
create or replace function public.submit_campaign_registration(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_type text := lower(coalesce(payload->>'reg_type',''));
  v_name text := left(btrim(coalesce(payload->>'full_name','')),120);
  v_mobile text := right(regexp_replace(coalesce(payload->>'mobile',''),'[^0-9]','','g'),10);
  v_village text := left(btrim(coalesce(payload->>'village','')),120);
  v_taluka text := nullif(left(btrim(coalesce(payload->>'taluka','')),120),'');
  v_district text := left(btrim(coalesce(payload->>'district','')),60);
  v_category text := lower(coalesce(nullif(payload->>'category',''),'general'));
  v_bill integer;
  v_kw numeric;
  v_recent public.campaign_web_registrations%rowtype;
  v_count integer;
  v_id uuid;
begin
  if v_type not in('village','home') then raise exception 'invalid_type'; end if;
  if length(v_name)<2 then raise exception 'invalid_name'; end if;
  if v_mobile !~ '^[6-9][0-9]{9}$' then raise exception 'invalid_mobile'; end if;
  if length(v_village)<1 then raise exception 'invalid_village'; end if;
  if length(v_district)<1 then raise exception 'invalid_district'; end if;
  if v_category not in('general','sc','st') then v_category:='general'; end if;
  if coalesce((payload->>'consent')::boolean,false) is not true then raise exception 'consent_required'; end if;
  begin v_bill := nullif(payload->>'monthly_bill','')::integer; exception when others then v_bill := null; end;
  if v_bill is not null and (v_bill<0 or v_bill>1000000) then v_bill:=null; end if;
  begin v_kw := nullif(payload->>'system_kw','')::numeric; exception when others then v_kw := null; end;
  if v_kw is not null and (v_kw<=0 or v_kw>10) then v_kw:=null; end if;

  -- Same person, same type and village within 30 minutes: treat as the same registration.
  select * into v_recent from public.campaign_web_registrations
   where mobile=v_mobile and reg_type=v_type and lower(village)=lower(v_village) and created_at>now()-interval '30 minutes'
   order by created_at desc limit 1;
  if found then return jsonb_build_object('ok',true,'id',v_recent.id,'duplicate',true); end if;

  -- At most 5 registrations per mobile per day, and a global brake against floods.
  select count(*) into v_count from public.campaign_web_registrations where mobile=v_mobile and created_at>now()-interval '1 day';
  if v_count>=5 then raise exception 'too_many'; end if;
  select count(*) into v_count from public.campaign_web_registrations where created_at>now()-interval '1 minute';
  if v_count>=60 then raise exception 'busy'; end if;

  insert into public.campaign_web_registrations(reg_type,full_name,mobile,village,taluka,district,role,homes_estimate,bill_band,monthly_bill,system_kw,category,consent,source,utm,page)
  values(v_type,v_name,v_mobile,v_village,v_taluka,v_district,
    nullif(left(coalesce(payload->>'role',''),40),''),
    nullif(left(coalesce(payload->>'homes_estimate',''),20),''),
    nullif(left(coalesce(payload->>'bill_band',''),30),''),
    v_bill,v_kw,v_category,true,
    coalesce(nullif(left(coalesce(payload->>'source',''),40),''),'website'),
    case when jsonb_typeof(payload->'utm')='object' then (select coalesce(jsonb_object_agg(key,left(value#>>'{}',120)),'{}'::jsonb) from (select * from jsonb_each(payload->'utm') limit 8) u) else '{}'::jsonb end,
    nullif(left(coalesce(payload->>'page',''),200),''))
  returning id into v_id;
  return jsonb_build_object('ok',true,'id',v_id,'duplicate',false);
end $$;

revoke all on function public.submit_campaign_registration(jsonb) from public;
grant execute on function public.submit_campaign_registration(jsonb) to anon, authenticated;

-- Log staff changes in the admin activity log when it exists (admin_sessions_activity migration).
do $$ begin
  if to_regprocedure('nis_security.log_row_change()') is not null then
    execute 'drop trigger if exists campaign_web_registrations_activity on public.campaign_web_registrations';
    execute $t$create trigger campaign_web_registrations_activity after update or delete on public.campaign_web_registrations for each row execute function nis_security.log_row_change('campaigns')$t$;
  end if;
end $$;

-- Editable content for the Abhiyan page, calculator and homepage block lives in cms_settings key 'abhiyan'
-- (Admin → Content → Solar Abhiyan). An empty row means "use the built-in defaults".
do $$ begin
  if to_regclass('public.cms_settings') is not null then
    begin
      insert into public.cms_settings(key,value) values('abhiyan','{}'::jsonb) on conflict(key) do nothing;
    exception when others then
      raise warning 'cms_settings row for abhiyan not created (%). The website uses its defaults until it is saved from Admin → Content → Solar Abhiyan.', sqlerrm;
    end;
  end if;
end $$;

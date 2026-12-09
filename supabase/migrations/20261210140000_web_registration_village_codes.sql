-- Website registrations: keep the exact LGD place picked in the District → Taluka → Village picker,
-- the Gujarati village name when the directory has one, and whether the person typed a village that is
-- not in the list. Safe to run more than once.

alter table public.campaign_web_registrations
  add column if not exists district_code text check(district_code is null or district_code ~ '^[0-9]{1,6}$'),
  add column if not exists taluka_code text check(taluka_code is null or taluka_code ~ '^[0-9]{1,6}$'),
  add column if not exists village_code text check(village_code is null or village_code ~ '^[0-9]{1,8}$'),
  add column if not exists village_gu text check(village_gu is null or length(village_gu)<=120),
  add column if not exists village_custom boolean not null default false;

create index if not exists campaign_web_reg_village_code on public.campaign_web_registrations(village_code) where village_code is not null;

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
  v_dcode text := nullif(regexp_replace(coalesce(payload->>'district_code',''),'[^0-9]','','g'),'');
  v_tcode text := nullif(regexp_replace(coalesce(payload->>'taluka_code',''),'[^0-9]','','g'),'');
  v_vcode text := nullif(regexp_replace(coalesce(payload->>'village_code',''),'[^0-9]','','g'),'');
  v_vgu text := nullif(left(btrim(coalesce(payload->>'village_gu','')),120),'');
  v_custom boolean := coalesce((payload->>'village_custom')::boolean, false);
  v_bill integer;
  v_kw numeric;
  v_recent public.campaign_web_registrations%rowtype;
  v_count integer;
  v_id uuid;
begin
  if v_type not in('village','home') then raise exception 'invalid_type'; end if;
  if length(v_name)<2 then raise exception 'invalid_name'; end if;
  if v_mobile !~ '^[6-9][0-9]{9}$' then raise exception 'invalid_mobile'; end if;
  if length(v_district)<1 then raise exception 'invalid_district'; end if;
  if length(v_village)<1 then raise exception 'invalid_village'; end if;
  if v_category not in('general','sc','st') then v_category:='general'; end if;
  if coalesce((payload->>'consent')::boolean,false) is not true then raise exception 'consent_required'; end if;
  if length(coalesce(v_dcode,''))>6 then v_dcode:=null; end if;
  if length(coalesce(v_tcode,''))>6 then v_tcode:=null; end if;
  if length(coalesce(v_vcode,''))>8 then v_vcode:=null; end if;
  if v_vcode is not null then v_custom:=false; end if;
  begin v_bill := nullif(payload->>'monthly_bill','')::integer; exception when others then v_bill := null; end;
  if v_bill is not null and (v_bill<0 or v_bill>1000000) then v_bill:=null; end if;
  begin v_kw := nullif(payload->>'system_kw','')::numeric; exception when others then v_kw := null; end;
  if v_kw is not null and (v_kw<=0 or v_kw>10) then v_kw:=null; end if;

  select * into v_recent from public.campaign_web_registrations
   where mobile=v_mobile and reg_type=v_type and lower(village)=lower(v_village) and created_at>now()-interval '30 minutes'
   order by created_at desc limit 1;
  if found then return jsonb_build_object('ok',true,'id',v_recent.id,'duplicate',true); end if;

  select count(*) into v_count from public.campaign_web_registrations where mobile=v_mobile and created_at>now()-interval '1 day';
  if v_count>=5 then raise exception 'too_many'; end if;
  select count(*) into v_count from public.campaign_web_registrations where created_at>now()-interval '1 minute';
  if v_count>=60 then raise exception 'busy'; end if;

  insert into public.campaign_web_registrations(reg_type,full_name,mobile,village,taluka,district,district_code,taluka_code,village_code,village_gu,village_custom,role,homes_estimate,bill_band,monthly_bill,system_kw,category,consent,source,utm,page)
  values(v_type,v_name,v_mobile,v_village,v_taluka,v_district,v_dcode,v_tcode,v_vcode,v_vgu,v_custom,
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

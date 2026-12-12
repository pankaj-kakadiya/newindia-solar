-- Warranty & after-sales service: one place for customers to claim any warranty or service
-- (panels, inverter, ACDB/DCDB, structure, wiring, earthing, net meter, battery, workmanship,
-- free service visits) and for staff to handle each claim end to end.
--
-- Customers never read or write the tables directly. They call:
--   submit_warranty_claim(payload)                    → {ok, claim_no}
--   track_warranty_claim(claim_no, mobile)            → status + customer-visible timeline
--   reply_warranty_claim(claim_no, mobile, msg, reopen) → adds a message, can reopen a resolved claim
--   rate_warranty_claim(claim_no, mobile, rating, feedback)
-- Photos are uploaded first to the private bucket warranty-files under incoming/<uuid>/… and
-- attached by submit_warranty_claim. Customers cannot read files back.
-- Staff with the `warranty` module permission work claims in Admin → Warranty & Service.
-- Safe to run more than once.

-- 1. Module, role, permissions ----------------------------------------------------------------
insert into public.admin_modules(module_key,label,description,route,sort_order)
values('warranty','Warranty & Service','Customer warranty claims, service visits, manufacturer claims and after-sales follow-up','/admin/warranty',28)
on conflict(module_key) do update set label=excluded.label,description=excluded.description,route=excluded.route,sort_order=excluded.sort_order;

do $$ begin
  if to_regclass('public.admin_role_definitions') is not null then
    insert into public.admin_role_definitions(role_key,name,description,sort_order,is_system) values
     ('service_engineer','Service Engineer','Handles warranty claims and service visits: sees all claims, updates status, visits, diagnosis and customer messages. Cannot delete or export.',250,false)
    on conflict(role_key) do update set name=excluded.name,description=excluded.description;
    insert into public.admin_role_permissions(role_key,module_key,can_view,can_create,can_edit,can_delete,can_approve,can_export)
    select 'service_engineer',m.module_key,false,false,false,false,false,false from public.admin_modules m
    on conflict(role_key,module_key) do nothing;
    insert into public.admin_role_permissions(role_key,module_key,can_view,can_create,can_edit,can_delete,can_approve,can_export)
    values('service_engineer','warranty',true,true,true,false,false,false)
    on conflict(role_key,module_key) do update set can_view=true,can_create=true,can_edit=true;
    update public.admin_role_permissions set can_view=true where role_key='service_engineer' and module_key='dashboard';
  end if;
end $$;

insert into public.admin_role_permissions(role_key,module_key,can_view,can_create,can_edit,can_delete,can_approve,can_export)
values('admin','warranty',true,true,true,true,true,true),
      ('general','warranty',false,false,false,false,false,false),
      ('sales','warranty',true,true,true,false,false,true)
on conflict(role_key,module_key) do update set can_view=excluded.can_view,can_create=excluded.can_create,can_edit=excluded.can_edit,can_delete=excluded.can_delete,can_approve=excluded.can_approve,can_export=excluded.can_export;


-- 2. Tables -------------------------------------------------------------------------------------
create table if not exists public.warranty_claims(
  id uuid primary key default gen_random_uuid(),
  claim_no text not null unique check(claim_no ~ '^W[A-Z0-9]{6}$'),
  customer_name text not null check(length(trim(customer_name)) between 2 and 120),
  mobile text not null check(mobile ~ '^[6-9][0-9]{9}$'),
  alt_mobile text check(alt_mobile is null or alt_mobile ~ '^[6-9][0-9]{9}$'),
  email text check(email is null or (length(email)<=160 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  customer_type text not null default 'home' check(customer_type in('home','society','business','dealer','farm','other')),
  address text check(address is null or length(address)<=400),
  village text check(village is null or length(village)<=120),
  taluka text check(taluka is null or length(taluka)<=120),
  district text check(district is null or length(district)<=60),
  pincode text check(pincode is null or pincode ~ '^[1-9][0-9]{5}$'),
  product_type text not null check(product_type in('solar_panel','inverter','acdb_dcdb','structure','cable_wiring','earthing_la','net_meter','battery','monitoring','workmanship','full_system','other')),
  warranty_type text not null default 'not_sure' check(warranty_type in('product','performance','workmanship','free_service','amc','not_sure')),
  brand text check(brand is null or length(brand)<=80),
  model text check(model is null or length(model)<=120),
  serial_no text check(serial_no is null or length(serial_no)<=120),
  invoice_no text check(invoice_no is null or length(invoice_no)<=80),
  order_ref text check(order_ref is null or length(order_ref)<=80),
  purchased_from text not null default 'newindia' check(purchased_from in('newindia','dealer','surya_ghar','other')),
  installed_on date,
  system_kw numeric(6,2) check(system_kw is null or (system_kw>0 and system_kw<=1000)),
  issue_category text not null default 'other' check(length(issue_category) between 1 and 40),
  issue_title text check(issue_title is null or length(issue_title)<=160),
  description text not null check(length(trim(description)) between 5 and 3000),
  preferred_visit date,
  preferred_time text check(preferred_time is null or preferred_time in('morning','afternoon','evening','any')),
  status text not null default 'new' check(status in('new','acknowledged','visit_scheduled','inspected','with_manufacturer','part_ordered','repair_in_progress','resolved','closed','rejected','cancelled')),
  priority text not null default 'normal' check(priority in('low','normal','high','urgent')),
  sla_due timestamptz,
  assigned_to uuid references public.profiles(id) on delete set null,
  visit_at timestamptz,
  visit_technician text check(visit_technician is null or length(visit_technician)<=120),
  coverage text not null default 'pending' check(coverage in('pending','covered','partly','not_covered')),
  diagnosis text check(diagnosis is null or length(diagnosis)<=3000),
  manufacturer_name text check(manufacturer_name is null or length(manufacturer_name)<=120),
  manufacturer_ticket text check(manufacturer_ticket is null or length(manufacturer_ticket)<=120),
  manufacturer_status text check(manufacturer_status is null or length(manufacturer_status)<=200),
  resolution text check(resolution is null or length(resolution)<=3000),
  replacement_serial text check(replacement_serial is null or length(replacement_serial)<=120),
  customer_charge numeric(12,2) not null default 0 check(customer_charge>=0),
  lead_id uuid,
  source text not null default 'website' check(source in('website','phone','whatsapp','visit','email','staff')),
  consent boolean not null default false,
  rating smallint check(rating is null or rating between 1 and 5),
  feedback text check(feedback is null or length(feedback)<=1000),
  rated_at timestamptz,
  reopen_count integer not null default 0,
  first_response_at timestamptz,
  resolved_at timestamptz,
  closed_at timestamptz,
  internal_notes text check(internal_notes is null or length(internal_notes)<=4000),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists warranty_claims_status_idx on public.warranty_claims(status,sla_due);
create index if not exists warranty_claims_mobile_idx on public.warranty_claims(mobile,created_at desc);
create index if not exists warranty_claims_created_idx on public.warranty_claims(created_at desc);
create index if not exists warranty_claims_assigned_idx on public.warranty_claims(assigned_to);

do $$ begin
  if to_regclass('public.campaign_leads') is not null and not exists(select 1 from pg_constraint where conname='warranty_claims_lead_fk') then
    alter table public.warranty_claims add constraint warranty_claims_lead_fk foreign key(lead_id) references public.campaign_leads(id) on delete set null;
  end if;
end $$;

create table if not exists public.warranty_claim_events(
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.warranty_claims(id) on delete cascade,
  event_type text not null check(event_type in('created','status','note','customer_update','customer_message','visit','assignment','file','feedback','reopened','manufacturer')),
  message text check(message is null or length(message)<=3000),
  from_status text,
  to_status text,
  customer_visible boolean not null default false,
  actor text not null default 'staff' check(actor in('customer','staff','system')),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists warranty_claim_events_claim_idx on public.warranty_claim_events(claim_id,created_at);

create table if not exists public.warranty_claim_files(
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.warranty_claims(id) on delete cascade,
  path text not null unique check(length(path) between 3 and 400),
  file_name text check(file_name is null or length(file_name)<=200),
  mime text check(mime is null or length(mime)<=100),
  size_bytes bigint,
  kind text not null default 'photo' check(kind in('photo','video','invoice','warranty_card','report','other')),
  from_customer boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists warranty_claim_files_claim_idx on public.warranty_claim_files(claim_id);

-- 3. Behaviour: claim number, SLA, timestamps, timeline ------------------------------------------
create or replace function public.warranty_new_claim_no() returns text language plpgsql set search_path='' as $$
declare a text:='ABCDEFGHJKMNPQRSTUVWXYZ23456789'; v text; i int;
begin
  loop
    v:='W';
    for i in 1..6 loop v:=v||substr(a,1+floor(random()*length(a))::int,1); end loop;
    exit when not exists(select 1 from public.warranty_claims where claim_no=v);
  end loop;
  return v;
end $$;

-- First response / visit target by priority.
create or replace function public.warranty_sla_hours(p text) returns int language sql immutable set search_path='' as $$
  select case p when 'urgent' then 24 when 'high' then 48 when 'low' then 120 else 72 end
$$;

create or replace function public.warranty_claims_before() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' then
    if new.claim_no is null or new.claim_no='' then new.claim_no:=public.warranty_new_claim_no(); end if;
    new.sla_due:=coalesce(new.sla_due,new.created_at+make_interval(hours=>public.warranty_sla_hours(new.priority)));
    if new.status<>'new' then new.first_response_at:=coalesce(new.first_response_at,now()); end if;
  else
    new.updated_at:=now();
    if new.priority is distinct from old.priority and new.resolved_at is null then
      new.sla_due:=old.created_at+make_interval(hours=>public.warranty_sla_hours(new.priority));
    end if;
    if old.status='new' and new.status<>'new' then new.first_response_at:=coalesce(new.first_response_at,now()); end if;
  end if;
  if new.status in('resolved','closed') then new.resolved_at:=coalesce(new.resolved_at,now()); end if;
  if new.status in('closed','rejected','cancelled') then new.closed_at:=coalesce(new.closed_at,now()); end if;
  if new.status not in('resolved','closed','rejected','cancelled') then new.resolved_at:=null; new.closed_at:=null; end if;
  return new;
end $$;
drop trigger if exists warranty_claims_before on public.warranty_claims;
create trigger warranty_claims_before before insert or update on public.warranty_claims for each row execute function public.warranty_claims_before();

-- Every status change and new owner goes on the timeline; status changes are shown to the customer.
create or replace function public.warranty_claims_after() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.status is distinct from old.status then
    insert into public.warranty_claim_events(claim_id,event_type,from_status,to_status,customer_visible,actor,created_by)
    values(new.id,'status',old.status,new.status,true,case when auth.uid() is null then 'system' else 'staff' end,auth.uid());
  end if;
  if new.assigned_to is distinct from old.assigned_to then
    insert into public.warranty_claim_events(claim_id,event_type,message,customer_visible,actor,created_by)
    values(new.id,'assignment',(select coalesce(p.full_name,'Staff') from public.profiles p where p.id=new.assigned_to),false,'staff',auth.uid());
  end if;
  if new.visit_at is distinct from old.visit_at and new.visit_at is not null then
    insert into public.warranty_claim_events(claim_id,event_type,message,customer_visible,actor,created_by)
    values(new.id,'visit',to_char(new.visit_at at time zone 'Asia/Kolkata','DD Mon YYYY, HH12:MI AM'),true,'staff',auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists warranty_claims_after on public.warranty_claims;
create trigger warranty_claims_after after update on public.warranty_claims for each row execute function public.warranty_claims_after();

-- 4. Row-level security ---------------------------------------------------------------------------
alter table public.warranty_claims enable row level security;
alter table public.warranty_claim_events enable row level security;
alter table public.warranty_claim_files enable row level security;
revoke all on public.warranty_claims, public.warranty_claim_events, public.warranty_claim_files from anon;
grant select,insert,update,delete on public.warranty_claims, public.warranty_claim_events, public.warranty_claim_files to authenticated;

drop policy if exists warranty_claims_view on public.warranty_claims;
drop policy if exists warranty_claims_create on public.warranty_claims;
drop policy if exists warranty_claims_edit on public.warranty_claims;
drop policy if exists warranty_claims_delete on public.warranty_claims;
create policy warranty_claims_view on public.warranty_claims for select to authenticated using(public.has_admin_permission('warranty','view'));
create policy warranty_claims_create on public.warranty_claims for insert to authenticated with check(public.has_admin_permission('warranty','create'));
create policy warranty_claims_edit on public.warranty_claims for update to authenticated using(public.has_admin_permission('warranty','edit')) with check(public.has_admin_permission('warranty','edit'));
create policy warranty_claims_delete on public.warranty_claims for delete to authenticated using(public.has_admin_permission('warranty','delete'));

drop policy if exists warranty_events_view on public.warranty_claim_events;
drop policy if exists warranty_events_create on public.warranty_claim_events;
drop policy if exists warranty_events_delete on public.warranty_claim_events;
create policy warranty_events_view on public.warranty_claim_events for select to authenticated using(public.has_admin_permission('warranty','view'));
create policy warranty_events_create on public.warranty_claim_events for insert to authenticated with check((public.has_admin_permission('warranty','edit') or public.has_admin_permission('warranty','create')) and actor='staff');
create policy warranty_events_delete on public.warranty_claim_events for delete to authenticated using(public.has_admin_permission('warranty','delete'));

drop policy if exists warranty_files_view on public.warranty_claim_files;
drop policy if exists warranty_files_create on public.warranty_claim_files;
drop policy if exists warranty_files_delete on public.warranty_claim_files;
create policy warranty_files_view on public.warranty_claim_files for select to authenticated using(public.has_admin_permission('warranty','view'));
create policy warranty_files_create on public.warranty_claim_files for insert to authenticated with check(public.has_admin_permission('warranty','edit') or public.has_admin_permission('warranty','create'));
create policy warranty_files_delete on public.warranty_claim_files for delete to authenticated using(public.has_admin_permission('warranty','edit'));

-- 5. Files bucket ---------------------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
    values('warranty-files','warranty-files',false,26214400,array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf','video/mp4','video/quicktime','video/3gpp'])
    on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
  end if;
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists warranty_files_customer_upload on storage.objects';
    execute 'drop policy if exists warranty_files_staff_read on storage.objects';
    execute 'drop policy if exists warranty_files_staff_upload on storage.objects';
    execute 'drop policy if exists warranty_files_staff_remove on storage.objects';
    -- Anyone may upload into incoming/<uuid>/… (photos for a claim being filled in); nobody but staff can read.
    execute $p$create policy warranty_files_customer_upload on storage.objects for insert to anon, authenticated
      with check(bucket_id='warranty-files' and (storage.foldername(name))[1]='incoming' and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$')$p$;
    execute $p$create policy warranty_files_staff_read on storage.objects for select to authenticated
      using(bucket_id='warranty-files' and public.has_admin_permission('warranty','view'))$p$;
    execute $p$create policy warranty_files_staff_upload on storage.objects for insert to authenticated
      with check(bucket_id='warranty-files' and (storage.foldername(name))[1]='claims' and (public.has_admin_permission('warranty','edit') or public.has_admin_permission('warranty','create')))$p$;
    execute $p$create policy warranty_files_staff_remove on storage.objects for delete to authenticated
      using(bucket_id='warranty-files' and public.has_admin_permission('warranty','edit'))$p$;
  end if;
end $$;

-- 6. Public functions ---------------------------------------------------------------------------
create or replace function public.submit_warranty_claim(payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_name text := left(btrim(coalesce(payload->>'customer_name','')),120);
  v_mobile text := right(regexp_replace(coalesce(payload->>'mobile',''),'[^0-9]','','g'),10);
  v_alt text := nullif(right(regexp_replace(coalesce(payload->>'alt_mobile',''),'[^0-9]','','g'),10),'');
  v_email text := nullif(lower(btrim(coalesce(payload->>'email',''))),'');
  v_product text := lower(coalesce(payload->>'product_type',''));
  v_wtype text := lower(coalesce(nullif(payload->>'warranty_type',''),'not_sure'));
  v_desc text := left(btrim(coalesce(payload->>'description','')),3000);
  v_pin text := nullif(regexp_replace(coalesce(payload->>'pincode',''),'[^0-9]','','g'),'');
  v_kw numeric; v_installed date; v_pref date; v_count int; v_recent public.warranty_claims%rowtype; v_lead uuid; v_id uuid; v_no text; f jsonb; v_files int:=0; v_urgent boolean;
begin
  if length(v_name)<2 then raise exception 'invalid_name'; end if;
  if v_mobile !~ '^[6-9][0-9]{9}$' then raise exception 'invalid_mobile'; end if;
  if v_alt is not null and v_alt !~ '^[6-9][0-9]{9}$' then v_alt:=null; end if;
  if v_email is not null and (length(v_email)>160 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then v_email:=null; end if;
  if v_product not in('solar_panel','inverter','acdb_dcdb','structure','cable_wiring','earthing_la','net_meter','battery','monitoring','workmanship','full_system','other') then raise exception 'invalid_product'; end if;
  if v_wtype not in('product','performance','workmanship','free_service','amc','not_sure') then v_wtype:='not_sure'; end if;
  if length(v_desc)<5 then raise exception 'invalid_description'; end if;
  if v_pin is not null and v_pin !~ '^[1-9][0-9]{5}$' then v_pin:=null; end if;
  if coalesce((payload->>'consent')::boolean,false) is not true then raise exception 'consent_required'; end if;
  begin v_kw := nullif(payload->>'system_kw','')::numeric; exception when others then v_kw:=null; end;
  if v_kw is not null and (v_kw<=0 or v_kw>1000) then v_kw:=null; end if;
  begin v_installed := nullif(payload->>'installed_on','')::date; exception when others then v_installed:=null; end;
  if v_installed is not null and (v_installed>current_date or v_installed<date '1990-01-01') then v_installed:=null; end if;
  begin v_pref := nullif(payload->>'preferred_visit','')::date; exception when others then v_pref:=null; end;
  if v_pref is not null and (v_pref<current_date or v_pref>current_date+60) then v_pref:=null; end if;

  -- Same mobile, same product, within 15 minutes: same claim (double tap).
  select * into v_recent from public.warranty_claims where mobile=v_mobile and product_type=v_product and created_at>now()-interval '15 minutes' order by created_at desc limit 1;
  if found then return jsonb_build_object('ok',true,'claim_no',v_recent.claim_no,'duplicate',true); end if;
  select count(*) into v_count from public.warranty_claims where mobile=v_mobile and created_at>now()-interval '1 day';
  if v_count>=5 then raise exception 'too_many'; end if;
  select count(*) into v_count from public.warranty_claims where created_at>now()-interval '1 minute';
  if v_count>=30 then raise exception 'busy'; end if;

  if to_regclass('public.campaign_leads') is not null then
    execute 'select id from public.campaign_leads where mobile=$1 order by created_at desc limit 1' into v_lead using v_mobile;
  end if;
  v_urgent := lower(coalesce(payload->>'issue_category','')) in('no_power','fire_spark','shock','structure_damage');

  insert into public.warranty_claims(claim_no,customer_name,mobile,alt_mobile,email,customer_type,address,village,taluka,district,pincode,product_type,warranty_type,brand,model,serial_no,invoice_no,order_ref,purchased_from,installed_on,system_kw,issue_category,issue_title,description,preferred_visit,preferred_time,priority,lead_id,source,consent,created_by)
  values(public.warranty_new_claim_no(),v_name,v_mobile,v_alt,v_email,
    case when payload->>'customer_type' in('home','society','business','dealer','farm','other') then payload->>'customer_type' else 'home' end,
    nullif(left(btrim(coalesce(payload->>'address','')),400),''),
    nullif(left(btrim(coalesce(payload->>'village','')),120),''),
    nullif(left(btrim(coalesce(payload->>'taluka','')),120),''),
    nullif(left(btrim(coalesce(payload->>'district','')),60),''),
    v_pin,v_product,v_wtype,
    nullif(left(btrim(coalesce(payload->>'brand','')),80),''),
    nullif(left(btrim(coalesce(payload->>'model','')),120),''),
    nullif(left(btrim(coalesce(payload->>'serial_no','')),120),''),
    nullif(left(btrim(coalesce(payload->>'invoice_no','')),80),''),
    nullif(left(btrim(coalesce(payload->>'order_ref','')),80),''),
    case when payload->>'purchased_from' in('newindia','dealer','surya_ghar','other') then payload->>'purchased_from' else 'newindia' end,
    v_installed,v_kw,
    coalesce(nullif(left(lower(regexp_replace(coalesce(payload->>'issue_category',''),'[^a-z_]','','g')),40),''),'other'),
    nullif(left(btrim(coalesce(payload->>'issue_title','')),160),''),
    v_desc,v_pref,
    case when payload->>'preferred_time' in('morning','afternoon','evening','any') then payload->>'preferred_time' else null end,
    case when v_urgent then 'urgent' else 'normal' end,
    v_lead,'website',true,null)
  returning id,claim_no into v_id,v_no;

  -- Attach photos uploaded to incoming/<uuid>/… (only files that exist and are not attached yet).
  if jsonb_typeof(payload->'files')='array' then
    for f in select value from jsonb_array_elements(payload->'files') limit 10 loop
      if (f->>'path') like 'incoming/%' and exists(select 1 from storage.objects o where o.bucket_id='warranty-files' and o.name=f->>'path')
         and not exists(select 1 from public.warranty_claim_files x where x.path=f->>'path') then
        insert into public.warranty_claim_files(claim_id,path,file_name,mime,size_bytes,kind,from_customer,created_by)
        select v_id,o.name,left(coalesce(f->>'name',''),200),o.metadata->>'mimetype',nullif(o.metadata->>'size','')::bigint,
          case when f->>'kind' in('photo','video','invoice','warranty_card','other') then f->>'kind' else 'photo' end,true,null
        from storage.objects o where o.bucket_id='warranty-files' and o.name=f->>'path';
        v_files:=v_files+1;
      end if;
    end loop;
  end if;

  insert into public.warranty_claim_events(claim_id,event_type,message,customer_visible,actor,created_by)
  values(v_id,'created',case when v_files>0 then v_files||' file(s) attached' else null end,true,'customer',null);
  return jsonb_build_object('ok',true,'claim_no',v_no,'duplicate',false,'files',v_files);
end $$;

create or replace function public.track_warranty_claim(p_claim_no text, p_mobile text)
returns jsonb language plpgsql security definer stable set search_path='' as $$
declare c public.warranty_claims%rowtype; v_mobile text := right(regexp_replace(coalesce(p_mobile,''),'[^0-9]','','g'),10);
begin
  select * into c from public.warranty_claims where claim_no=upper(btrim(coalesce(p_claim_no,''))) and mobile=v_mobile;
  if not found then raise exception 'not_found'; end if;
  return jsonb_build_object(
    'claim_no',c.claim_no,'customer_name',split_part(c.customer_name,' ',1),'status',c.status,'product_type',c.product_type,'warranty_type',c.warranty_type,
    'issue_title',c.issue_title,'issue_category',c.issue_category,'created_at',c.created_at,'visit_at',c.visit_at,'coverage',c.coverage,
    'resolution',case when c.status in('resolved','closed','rejected') then c.resolution end,'customer_charge',c.customer_charge,
    'rating',c.rating,'resolved_at',c.resolved_at,'can_reopen',c.status in('resolved','closed') and coalesce(c.resolved_at,c.updated_at)>now()-interval '30 days',
    'events',coalesce((select jsonb_agg(jsonb_build_object('type',e.event_type,'message',e.message,'status',e.to_status,'actor',e.actor,'at',e.created_at) order by e.created_at)
       from public.warranty_claim_events e where e.claim_id=c.id and e.customer_visible),'[]'::jsonb));
end $$;

create or replace function public.reply_warranty_claim(p_claim_no text, p_mobile text, p_message text, p_reopen boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.warranty_claims%rowtype; v_mobile text := right(regexp_replace(coalesce(p_mobile,''),'[^0-9]','','g'),10); v_msg text := left(btrim(coalesce(p_message,'')),1000); v_n int;
begin
  select * into c from public.warranty_claims where claim_no=upper(btrim(coalesce(p_claim_no,''))) and mobile=v_mobile for update;
  if not found then raise exception 'not_found'; end if;
  if length(v_msg)<2 then raise exception 'invalid_message'; end if;
  select count(*) into v_n from public.warranty_claim_events where claim_id=c.id and actor='customer' and created_at>now()-interval '1 day';
  if v_n>=10 then raise exception 'too_many'; end if;
  insert into public.warranty_claim_events(claim_id,event_type,message,customer_visible,actor,created_by) values(c.id,'customer_message',v_msg,true,'customer',null);
  if coalesce(p_reopen,false) and c.status in('resolved','closed') and coalesce(c.resolved_at,c.updated_at)>now()-interval '30 days' then
    update public.warranty_claims set status='acknowledged',reopen_count=reopen_count+1,priority=case when priority in('low','normal') then 'high' else priority end where id=c.id;
    insert into public.warranty_claim_events(claim_id,event_type,customer_visible,actor,created_by) values(c.id,'reopened',true,'customer',null);
  end if;
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.rate_warranty_claim(p_claim_no text, p_mobile text, p_rating int, p_feedback text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.warranty_claims%rowtype; v_mobile text := right(regexp_replace(coalesce(p_mobile,''),'[^0-9]','','g'),10);
begin
  select * into c from public.warranty_claims where claim_no=upper(btrim(coalesce(p_claim_no,''))) and mobile=v_mobile for update;
  if not found then raise exception 'not_found'; end if;
  if c.status not in('resolved','closed') then raise exception 'not_resolved'; end if;
  if p_rating is null or p_rating<1 or p_rating>5 then raise exception 'invalid_rating'; end if;
  update public.warranty_claims set rating=p_rating,feedback=nullif(left(btrim(coalesce(p_feedback,'')),1000),''),rated_at=now() where id=c.id;
  insert into public.warranty_claim_events(claim_id,event_type,message,customer_visible,actor,created_by)
  values(c.id,'feedback',p_rating||'★'||coalesce(' · '||nullif(left(btrim(coalesce(p_feedback,'')),300),''),''),true,'customer',null);
  return jsonb_build_object('ok',true);
end $$;

revoke all on function public.submit_warranty_claim(jsonb) from public;
revoke all on function public.track_warranty_claim(text,text) from public;
revoke all on function public.reply_warranty_claim(text,text,text,boolean) from public;
revoke all on function public.rate_warranty_claim(text,text,int,text) from public;
revoke all on function public.warranty_new_claim_no() from public;
grant execute on function public.submit_warranty_claim(jsonb) to anon, authenticated;
grant execute on function public.track_warranty_claim(text,text) to anon, authenticated;
grant execute on function public.reply_warranty_claim(text,text,text,boolean) to anon, authenticated;
grant execute on function public.rate_warranty_claim(text,text,int,text) to anon, authenticated;
grant execute on function public.warranty_new_claim_no() to authenticated;

-- Staff changes go to the admin activity log when it exists.
do $$ begin
  if to_regprocedure('nis_security.log_row_change()') is not null then
    execute 'drop trigger if exists warranty_claims_activity on public.warranty_claims';
    execute $t$create trigger warranty_claims_activity after update or delete on public.warranty_claims for each row execute function nis_security.log_row_change('warranty')$t$;
  end if;
end $$;

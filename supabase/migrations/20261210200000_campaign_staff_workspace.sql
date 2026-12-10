-- Surya Ghar campaign: staff workspace, "own work only" visibility and camp documents.
--
-- Who sees what (decided by Pankaj, 10 Dec 2026):
--  * Admins and anyone with campaigns Approve, Delete or Export (Campaign Manager, Sales) see everything.
--  * Other campaign staff (Tele-caller, Camp Planner, Field Executive) see households assigned to them,
--    households they added, and households in camps they plan. Website registrations: the shared
--    unassigned queue plus the ones assigned to them.
--  * Registration Partner (Ananya Solar) sees only households handed to them; no website registrations.
-- Re-runnable.

-- 1. Roles --------------------------------------------------------------------------------------
insert into public.admin_role_definitions(role_key,name,description,sort_order,is_system) values
 ('tele_caller','Surya Ghar Tele-caller','Calls website registrations and assigned households, updates status, follow-ups and notes. Sees only own work. Cannot delete or export.',220,false),
 ('camp_planner','Surya Ghar Camp Planner','Plans village camps, registers households on camp day and uploads their documents. Sees own camps and households. Cannot delete or export.',230,false),
 ('registration_partner','Registration Partner (Ananya Solar)','Partner login: sees only households handed over for portal registration, downloads their documents, enters application numbers and updates registration steps.',240,false)
on conflict(role_key) do update set name=excluded.name,description=excluded.description;

insert into public.admin_role_permissions(role_key,module_key,can_view,can_create,can_edit,can_delete,can_approve,can_export)
select r.role_key,m.module_key,false,false,false,false,false,false
from (values('tele_caller'),('camp_planner'),('registration_partner')) r(role_key) cross join public.admin_modules m
on conflict(role_key,module_key) do nothing;

update public.admin_role_permissions set can_view=true,can_create=true,can_edit=true,can_delete=false,can_approve=false,can_export=false
 where role_key in('tele_caller','camp_planner') and module_key='campaigns';
update public.admin_role_permissions set can_view=true,can_create=false,can_edit=true,can_delete=false,can_approve=false,can_export=false
 where role_key='registration_partner' and module_key='campaigns';
update public.admin_role_permissions set can_view=true
 where role_key in('tele_caller','camp_planner') and module_key in('dashboard','search','notifications');
-- The admin home page needs dashboard view, otherwise a partner bounces between /admin and access denied.
update public.admin_role_permissions set can_view=true
 where role_key='registration_partner' and module_key='dashboard';

-- 2. Assignment columns ---------------------------------------------------------------------------
alter table public.campaign_leads add column if not exists partner_user_id uuid references public.profiles(id) on delete set null;
alter table public.campaign_leads add column if not exists partner_assigned_at timestamptz;
alter table public.campaign_camps add column if not exists planner_id uuid references public.profiles(id) on delete set null;
alter table public.campaign_camps alter column planner_id set default auth.uid();
create index if not exists campaign_leads_assigned on public.campaign_leads(assigned_to);
create index if not exists campaign_leads_partner on public.campaign_leads(partner_user_id);
create index if not exists campaign_leads_created_by on public.campaign_leads(created_by);
create index if not exists campaign_camps_planner on public.campaign_camps(planner_id);
create index if not exists campaign_web_reg_assigned on public.campaign_web_registrations(assigned_to);

-- 3. Visibility helpers -------------------------------------------------------------------------------
create or replace function public.campaign_sees_all() returns boolean
language sql stable security definer set search_path='' as $$
  select public.has_admin_permission('campaigns','approve')
      or public.has_admin_permission('campaigns','delete')
      or public.has_admin_permission('campaigns','export')
$$;

create or replace function public.campaign_is_partner() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles p where p.id=auth.uid() and p.role::text='staff' and p.admin_role='registration_partner')
$$;

create or replace function public.campaign_can_see_lead(p_lead uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select p_lead is not null and public.has_admin_permission('campaigns','view') and (
    public.campaign_sees_all()
    or exists(
      select 1 from public.campaign_leads l
      where l.id=p_lead and (
        l.partner_user_id=auth.uid()
        or (not public.campaign_is_partner() and (
          l.assigned_to=auth.uid() or l.created_by=auth.uid()
          or exists(select 1 from public.campaign_camps c where c.id=l.camp_id and c.planner_id=auth.uid())
        ))
      )
    )
  )
$$;

revoke all on function public.campaign_sees_all(),public.campaign_is_partner(),public.campaign_can_see_lead(uuid) from public,anon;
grant execute on function public.campaign_sees_all(),public.campaign_is_partner(),public.campaign_can_see_lead(uuid) to authenticated;

-- 4. Households: own work only ----------------------------------------------------------------------------
drop policy if exists campaign_leads_view on public.campaign_leads;
drop policy if exists campaign_leads_edit on public.campaign_leads;
drop policy if exists campaign_leads_delete on public.campaign_leads;
create policy campaign_leads_view on public.campaign_leads for select to authenticated using(
  public.has_admin_permission('campaigns','view') and (
    public.campaign_sees_all() or partner_user_id=(select auth.uid())
    or (not public.campaign_is_partner() and (
      assigned_to=(select auth.uid()) or created_by=(select auth.uid())
      or camp_id in (select c.id from public.campaign_camps c where c.planner_id=(select auth.uid()))
    ))
  ));
create policy campaign_leads_edit on public.campaign_leads for update to authenticated using(
  public.has_admin_permission('campaigns','edit') and (
    public.campaign_sees_all() or partner_user_id=(select auth.uid())
    or (not public.campaign_is_partner() and (
      assigned_to=(select auth.uid()) or created_by=(select auth.uid())
      or camp_id in (select c.id from public.campaign_camps c where c.planner_id=(select auth.uid()))
    ))
  )) with check(public.has_admin_permission('campaigns','edit'));
create policy campaign_leads_delete on public.campaign_leads for delete to authenticated using(
  public.has_admin_permission('campaigns','delete') and public.campaign_sees_all());

-- A partner may update only registration work, never reassign households or change money fields.
create or replace function public.campaign_leads_partner_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if public.campaign_is_partner() and not public.campaign_sees_all() then
    if new.assigned_to is distinct from old.assigned_to or new.partner_user_id is distinct from old.partner_user_id
       or new.camp_id is distinct from old.camp_id or new.quoted_price is distinct from old.quoted_price
       or new.full_name is distinct from old.full_name or new.mobile is distinct from old.mobile
       or new.central_subsidy_received is distinct from old.central_subsidy_received
       or new.state_subsidy_received is distinct from old.state_subsidy_received then
      raise exception 'partner_cannot_change_field';
    end if;
  end if;
  if new.partner_user_id is distinct from old.partner_user_id then
    new.partner_assigned_at := case when new.partner_user_id is null then null else now() end;
  end if;
  return new;
end $$;
drop trigger if exists campaign_leads_partner_guard on public.campaign_leads;
create trigger campaign_leads_partner_guard before update on public.campaign_leads for each row execute function public.campaign_leads_partner_guard();

-- 5. Activity log follows the household ---------------------------------------------------------------
alter table public.campaign_lead_activities drop constraint if exists campaign_lead_activities_activity_type_check;
alter table public.campaign_lead_activities add constraint campaign_lead_activities_activity_type_check
  check(activity_type in('note','call','whatsapp','visit','stage_change','system','process','document','assignment'));
drop policy if exists campaign_activities_view on public.campaign_lead_activities;
drop policy if exists campaign_activities_create on public.campaign_lead_activities;
create policy campaign_activities_view on public.campaign_lead_activities for select to authenticated using(public.campaign_can_see_lead(lead_id));
create policy campaign_activities_create on public.campaign_lead_activities for insert to authenticated with check(
  (public.has_admin_permission('campaigns','create') or public.has_admin_permission('campaigns','edit'))
  and created_by=(select auth.uid()) and public.campaign_can_see_lead(lead_id));

-- 6. Website registrations: shared unassigned queue + own; partners never see them --------------------------
drop policy if exists campaign_web_reg_view on public.campaign_web_registrations;
drop policy if exists campaign_web_reg_edit on public.campaign_web_registrations;
drop policy if exists campaign_web_reg_delete on public.campaign_web_registrations;
create policy campaign_web_reg_view on public.campaign_web_registrations for select to authenticated using(
  public.has_admin_permission('campaigns','view') and not public.campaign_is_partner()
  and (public.campaign_sees_all() or assigned_to is null or assigned_to=(select auth.uid())));
create policy campaign_web_reg_edit on public.campaign_web_registrations for update to authenticated using(
  public.has_admin_permission('campaigns','edit') and not public.campaign_is_partner()
  and (public.campaign_sees_all() or assigned_to is null or assigned_to=(select auth.uid())))
  with check(public.has_admin_permission('campaigns','edit') and (public.campaign_sees_all() or assigned_to is null or assigned_to=(select auth.uid())));
create policy campaign_web_reg_delete on public.campaign_web_registrations for delete to authenticated using(
  public.has_admin_permission('campaigns','delete') and public.campaign_sees_all());

-- 7. Household documents -----------------------------------------------------------------------------------
create table if not exists public.campaign_lead_documents(
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.campaign_leads(id) on delete cascade,
  doc_type text not null check(doc_type in(
    'light_bill','aadhaar','bank_proof','photo','roof_photo','property_proof','caste_certificate',
    'site_survey','panels_installed','inverter','net_meter','earthing','customer_with_system','other')),
  file_path text not null unique check(length(file_path) between 10 and 300),
  file_name text check(file_name is null or length(file_name)<=200),
  mime_type text check(mime_type is null or mime_type ~ '^(image/[a-z0-9.+-]+|application/pdf)$'),
  size_bytes integer check(size_bytes is null or size_bytes between 1 and 15728640),
  status text not null default 'uploaded' check(status in('uploaded','verified','rejected')),
  note text check(note is null or length(note)<=500),
  uploaded_by uuid references public.profiles(id) on delete set null default auth.uid(),
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists campaign_lead_documents_lead on public.campaign_lead_documents(lead_id,doc_type);
alter table public.campaign_lead_documents enable row level security;
revoke all on public.campaign_lead_documents from anon,public;
grant select,insert,update,delete on public.campaign_lead_documents to authenticated;
drop policy if exists campaign_docs_view on public.campaign_lead_documents;
drop policy if exists campaign_docs_create on public.campaign_lead_documents;
drop policy if exists campaign_docs_edit on public.campaign_lead_documents;
drop policy if exists campaign_docs_delete on public.campaign_lead_documents;
create policy campaign_docs_view on public.campaign_lead_documents for select to authenticated using(public.campaign_can_see_lead(lead_id));
create policy campaign_docs_create on public.campaign_lead_documents for insert to authenticated with check(
  (public.has_admin_permission('campaigns','create') or public.has_admin_permission('campaigns','edit'))
  and public.campaign_can_see_lead(lead_id) and uploaded_by=(select auth.uid())
  and file_path like lead_id::text||'/%');
create policy campaign_docs_edit on public.campaign_lead_documents for update to authenticated using(
  public.has_admin_permission('campaigns','edit') and public.campaign_can_see_lead(lead_id))
  with check(public.has_admin_permission('campaigns','edit') and public.campaign_can_see_lead(lead_id));
create policy campaign_docs_delete on public.campaign_lead_documents for delete to authenticated using(
  public.has_admin_permission('campaigns','edit') and public.campaign_can_see_lead(lead_id)
  and (public.campaign_sees_all() or uploaded_by=(select auth.uid())));

-- Files live in a private bucket: campaign-docs/<lead_id>/<random>.<ext>. Only people who can see the
-- household can read or add its files; links are short-lived signed URLs.
create or replace function public.campaign_doc_lead(p_name text) returns uuid
language plpgsql immutable set search_path='' as $$
begin
  return split_part(p_name,'/',1)::uuid;
exception when others then return null;
end $$;

do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
    values('campaign-docs','campaign-docs',false,15728640,array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'])
    on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
  end if;
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists campaign_docs_read on storage.objects';
    execute 'drop policy if exists campaign_docs_upload on storage.objects';
    execute 'drop policy if exists campaign_docs_remove on storage.objects';
    execute $p$create policy campaign_docs_read on storage.objects for select to authenticated
      using(bucket_id='campaign-docs' and public.campaign_can_see_lead(public.campaign_doc_lead(name)))$p$;
    execute $p$create policy campaign_docs_upload on storage.objects for insert to authenticated
      with check(bucket_id='campaign-docs' and (public.has_admin_permission('campaigns','create') or public.has_admin_permission('campaigns','edit'))
        and public.campaign_can_see_lead(public.campaign_doc_lead(name)))$p$;
    execute $p$create policy campaign_docs_remove on storage.objects for delete to authenticated
      using(bucket_id='campaign-docs' and public.has_admin_permission('campaigns','edit') and public.campaign_can_see_lead(public.campaign_doc_lead(name)))$p$;
  end if;
end $$;

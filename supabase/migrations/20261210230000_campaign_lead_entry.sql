-- Lead entry upgrade: leads can come from any Gujarat district (district → taluka → village
-- dropdowns use the full LGD list), and the lead source gets a free-text detail
-- (referred by, agent name, WhatsApp group …). Safe to run more than once.

alter table public.campaign_leads drop constraint if exists campaign_leads_district_check;
alter table public.campaign_leads add constraint campaign_leads_district_check
  check (length(trim(district)) between 1 and 60);

alter table public.campaign_leads add column if not exists lead_source_detail text;
alter table public.campaign_leads drop constraint if exists campaign_leads_lead_source_detail_check;
alter table public.campaign_leads add constraint campaign_leads_lead_source_detail_check
  check (lead_source_detail is null or length(lead_source_detail) <= 120);

alter table public.campaign_leads drop constraint if exists campaign_leads_lead_source_check;
alter table public.campaign_leads add constraint campaign_leads_lead_source_check
  check (length(trim(lead_source)) between 1 and 40);

create index if not exists campaign_leads_source_idx on public.campaign_leads(lead_source);

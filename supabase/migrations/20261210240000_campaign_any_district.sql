-- Camps, venues, the team's village list and targets can be in any Gujarat district
-- (the camp form now uses the full LGD district → taluka → village list). Safe to run more than once.

alter table public.campaign_camps drop constraint if exists campaign_camps_district_check;
alter table public.campaign_camps add constraint campaign_camps_district_check check (length(trim(district)) between 1 and 60);

alter table public.campaign_venues drop constraint if exists campaign_venues_district_check;
alter table public.campaign_venues add constraint campaign_venues_district_check check (length(trim(district)) between 1 and 60);

alter table public.geo_villages drop constraint if exists geo_villages_district_check;
alter table public.geo_villages add constraint geo_villages_district_check check (length(trim(district)) between 1 and 60);

alter table public.campaign_targets drop constraint if exists campaign_targets_district_check;
alter table public.campaign_targets add constraint campaign_targets_district_check check (district is null or length(trim(district)) between 1 and 60);

create index if not exists campaign_camps_date_idx on public.campaign_camps(camp_date);

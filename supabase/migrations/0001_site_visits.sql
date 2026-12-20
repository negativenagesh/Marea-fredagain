-- One row per visitor IP (stored only as an HMAC hash); repeat visits increment visit_count.
create table if not exists public.site_visits (
  ip_hash      text primary key,
  visit_count  integer     not null default 1,
  first_seen   timestamptz not null default now(),
  last_seen    timestamptz not null default now(),
  country text, region text, city text, latitude text, longitude text, timezone text,
  user_agent text, language text, referrer text, screen text, platform text, last_path text
);
alter table public.site_visits enable row level security;  -- no policies: only the service role can touch it

create or replace function public.log_visit(p_ip_hash text, p jsonb)
returns integer
language sql
security definer
set search_path = public
as $$
  insert into site_visits as v (ip_hash, country, region, city, latitude, longitude, timezone,
                                user_agent, language, referrer, screen, platform, last_path)
  values (p_ip_hash, p->>'country', p->>'region', p->>'city', p->>'latitude', p->>'longitude', p->>'timezone',
          p->>'user_agent', p->>'language', p->>'referrer', p->>'screen', p->>'platform', p->>'last_path')
  on conflict (ip_hash) do update set
    visit_count = v.visit_count + 1,
    last_seen   = now(),
    country = excluded.country, region = excluded.region, city = excluded.city,
    latitude = excluded.latitude, longitude = excluded.longitude, timezone = excluded.timezone,
    user_agent = excluded.user_agent, language = excluded.language,
    referrer = coalesce(excluded.referrer, v.referrer), screen = excluded.screen,
    platform = excluded.platform, last_path = excluded.last_path
  returning visit_count;
$$;
revoke all on function public.log_visit(text, jsonb) from public, anon, authenticated;
grant execute on function public.log_visit(text, jsonb) to service_role;

-- Rate limiting runs in code: the app inserts one row per request and counts the bucket's rows.
-- Bucket names carry their minute or day window, so old rows never count again.
create table public.rag_rate_limit_hits (
  id bigint generated always as identity primary key,
  bucket text not null,
  created_at timestamptz not null default now()
);

create index rag_rate_limit_hits_bucket_idx on public.rag_rate_limit_hits (bucket);
create index rag_rate_limit_hits_created_at_idx on public.rag_rate_limit_hits (created_at);

alter table public.rag_rate_limit_hits enable row level security;

revoke all on public.rag_rate_limit_hits from anon, authenticated;
grant all on public.rag_rate_limit_hits to service_role;

drop function if exists public.hit_rag_rate_limit(text, integer, integer);
drop table if exists public.rag_rate_limits;

-- Anonymous project statistics. Run once in the Supabase SQL editor.
create table if not exists public.project_views (
  project_id text not null,
  visitor_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (project_id, visitor_id),
  check (project_id ~ '^[a-z0-9-]{1,80}$')
);

create table if not exists public.project_ratings (
  project_id text not null,
  visitor_id uuid not null,
  rating numeric(2,1) not null check (rating >= 0 and rating <= 5 and rating * 2 = trunc(rating * 2)),
  updated_at timestamptz not null default now(),
  primary key (project_id, visitor_id),
  check (project_id ~ '^[a-z0-9-]{1,80}$')
);

create table if not exists public.project_request_limits (
  project_id text not null,
  visitor_id uuid not null,
  last_write timestamptz not null default now(),
  primary key (project_id, visitor_id)
);

alter table public.project_views enable row level security;
alter table public.project_ratings enable row level security;
revoke all on public.project_views, public.project_ratings from anon, authenticated;
revoke all on public.project_request_limits from anon, authenticated;

create or replace function public.check_project_write_limit(p_project_id text, p_visitor_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare affected integer;
begin
  insert into project_request_limits(project_id, visitor_id, last_write)
  values (p_project_id, p_visitor_id, now())
  on conflict (project_id, visitor_id) do update set last_write = now()
    where project_request_limits.last_write < now() - interval '1 second';
  get diagnostics affected = row_count;
  if affected = 0 then raise exception 'rate limit exceeded'; end if;
end $$;

create or replace function public.project_stats(p_project_id text, p_visitor_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare result jsonb;
begin
  if p_project_id !~ '^[a-z0-9-]{1,80}$' then raise exception 'invalid project'; end if;
  select jsonb_build_object(
    'unique_viewers', (select count(*) from project_views where project_id = p_project_id),
    'rating_count', (select count(*) from project_ratings where project_id = p_project_id and rating > 0),
    'rating_average', coalesce((select round(avg(rating), 1) from project_ratings where project_id = p_project_id and rating > 0), 0),
    'user_rating', coalesce((select rating from project_ratings where project_id = p_project_id and visitor_id = p_visitor_id), 0)
  ) into result;
  return result;
end $$;

create or replace function public.project_view(p_project_id text, p_visitor_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_project_id !~ '^[a-z0-9-]{1,80}$' or p_visitor_id is null then raise exception 'invalid view'; end if;
  perform check_project_write_limit(p_project_id, p_visitor_id);
  insert into project_views(project_id, visitor_id) values (p_project_id, p_visitor_id) on conflict do nothing;
  return project_stats(p_project_id);
end $$;

create or replace function public.project_rate(p_project_id text, p_visitor_id uuid, p_rating numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_project_id !~ '^[a-z0-9-]{1,80}$' or p_visitor_id is null or p_rating < 0 or p_rating > 5 or p_rating * 2 <> trunc(p_rating * 2) then
    raise exception 'invalid rating';
  end if;
  perform check_project_write_limit(p_project_id, p_visitor_id);
  if p_rating = 0 then
    delete from project_ratings where project_id = p_project_id and visitor_id = p_visitor_id;
  else
    insert into project_ratings(project_id, visitor_id, rating) values (p_project_id, p_visitor_id, p_rating)
    on conflict (project_id, visitor_id) do update set rating = excluded.rating, updated_at = now();
  end if;
  return project_stats(p_project_id);
end $$;

revoke all on function public.project_stats(text, uuid), public.project_view(text, uuid), public.project_rate(text, uuid, numeric), public.check_project_write_limit(text, uuid) from public;
grant execute on function public.project_stats(text, uuid), public.project_view(text, uuid), public.project_rate(text, uuid, numeric) to anon, authenticated;

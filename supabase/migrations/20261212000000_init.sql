-- Matcha Rank: initial schema
-- Profiles, reviews, likes, comments, follows, top lists, photo storage, with row level security.

-- ───────────── profiles ─────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9._]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 120),
  hue smallint not null default 120 check (hue between 0 and 359),
  created_at timestamptz not null default now()
);

-- Create a profile when someone signs up. The handle and name come from sign-up metadata.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  base text := lower(regexp_replace(coalesce(new.raw_user_meta_data ->> 'handle', split_part(new.email, '@', 1)), '[^a-zA-Z0-9._]', '', 'g'));
  h text;
begin
  if char_length(base) < 3 then base := base || 'matcha'; end if;
  h := left(base, 24);
  if exists (select 1 from public.profiles where handle = h) then
    h := left(base, 19) || '.' || substr(md5(random()::text), 1, 4);
  end if;
  insert into public.profiles (id, handle, display_name, hue)
  values (
    new.id,
    h,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), h), 40),
    (floor(random() * 360))::smallint
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────── reviews ─────────────
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('cafe', 'powder')),
  name text not null check (char_length(name) between 1 and 80),
  menu text not null default '' check (char_length(menu) <= 80),
  drink text not null check (drink in ('latte','usucha','koicha','strawberry','dirty','coconut','yuzu','hojicha','powder')),
  price integer check (price between 0 and 100000),
  link text check (link is null or link ~* '^https?://'),
  umami numeric(2,1) not null check (umami between 1 and 5),
  strong numeric(2,1) not null check (strong between 1 and 5),
  aroma numeric(2,1) not null check (aroma between 1 and 5),
  color numeric(2,1) not null check (color between 1 and 5),
  value numeric(2,1) not null check (value between 1 and 5),
  vibe numeric(2,1) check (vibe between 1 and 5),
  sweet smallint check (sweet in (0, 25, 50, 75, 100)),
  milk text not null default '' check (char_length(milk) <= 30),
  grade text not null default '' check (grade in ('', 'Ceremonial', 'Premium', 'Culinary')),
  tags text[] not null default '{}' check (coalesce(array_length(tags, 1), 0) <= 4),
  body text not null default '' check (char_length(body) <= 240),
  photo_path text,
  tier text check (tier in ('S','A','B','C','D')),
  created_at timestamptz not null default now()
);
create index reviews_created_idx on public.reviews (created_at desc);
create index reviews_user_idx on public.reviews (user_id, created_at desc);

-- ───────────── likes, comments, follows ─────────────
create table public.likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  review_id uuid not null references public.reviews (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, review_id)
);
create index likes_review_idx on public.likes (review_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 200),
  created_at timestamptz not null default now()
);
create index comments_review_idx on public.comments (review_id, created_at);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

-- Top 3 / Top 5: one row per user and list size; slots may be empty (null).
create table public.top_lists (
  user_id uuid not null references public.profiles (id) on delete cascade,
  n smallint not null check (n in (3, 5)),
  review_ids uuid[] not null default '{}' check (coalesce(array_length(review_ids, 1), 0) <= n),
  updated_at timestamptz not null default now(),
  primary key (user_id, n)
);

-- ───────────── views ─────────────
create view public.review_feed with (security_invoker = true) as
select
  r.*,
  round((r.umami + r.strong + r.aroma + r.color + r.value) / 5.0, 2) as score,
  p.handle, p.display_name, p.hue,
  (select count(*) from public.likes l where l.review_id = r.id)::int as like_count,
  (select count(*) from public.comments c where c.review_id = r.id)::int as comment_count
from public.reviews r
join public.profiles p on p.id = r.user_id;

create view public.place_rankings with (security_invoker = true) as
select
  min(r.name) as name,
  r.kind,
  (array_agg(r.drink order by r.created_at desc))[1] as drink,
  (array_agg(r.color order by r.created_at desc))[1] as color,
  (array_agg(r.link order by r.created_at desc) filter (where r.link is not null))[1] as link,
  round(avg((r.umami + r.strong + r.aroma + r.color + r.value) / 5.0), 2) as score,
  round(avg(r.vibe), 2) as vibe,
  count(*)::int as review_count
from public.reviews r
group by lower(trim(r.name)), r.kind;

create view public.profile_stats with (security_invoker = true) as
select
  p.id,
  (select count(*) from public.reviews r where r.user_id = p.id)::int as review_count,
  (select count(*) from public.follows f where f.followee_id = p.id)::int as follower_count,
  (select count(*) from public.follows f where f.follower_id = p.id)::int as following_count,
  (select count(*) from public.likes l join public.reviews r on r.id = l.review_id where r.user_id = p.id)::int as like_count
from public.profiles p;

-- ───────────── row level security ─────────────
alter table public.profiles enable row level security;
alter table public.reviews enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.top_lists enable row level security;

create policy "profiles are public" on public.profiles for select using (true);
create policy "edit own profile" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "reviews are public" on public.reviews for select using (true);
create policy "post own reviews" on public.reviews for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "edit own reviews" on public.reviews for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own reviews" on public.reviews for delete to authenticated using ((select auth.uid()) = user_id);

create policy "likes are public" on public.likes for select using (true);
create policy "like as yourself" on public.likes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "unlike your own" on public.likes for delete to authenticated using ((select auth.uid()) = user_id);

create policy "comments are public" on public.comments for select using (true);
create policy "comment as yourself" on public.comments for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "delete own comments" on public.comments for delete to authenticated using ((select auth.uid()) = user_id);

create policy "follows are public" on public.follows for select using (true);
create policy "follow as yourself" on public.follows for insert to authenticated with check ((select auth.uid()) = follower_id);
create policy "unfollow your own" on public.follows for delete to authenticated using ((select auth.uid()) = follower_id);

create policy "top lists are public" on public.top_lists for select using (true);
create policy "write own top lists" on public.top_lists for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own top lists" on public.top_lists for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ───────────── photo storage ─────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "photos are public" on storage.objects for select using (bucket_id = 'photos');
create policy "upload into own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

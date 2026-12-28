create table if not exists public.profiles (id uuid primary key references auth.users on delete cascade, username text);
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users on delete cascade,
  image_url text not null, created_at timestamptz default now());
alter table public.posts add column if not exists title text, add column if not exists category text;
create table if not exists public.pv_saves (
  user_id uuid references auth.users on delete cascade, post_id text, primary key (user_id, post_id));

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.pv_saves enable row level security;
grant select on public.posts, public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant insert, delete on public.posts to authenticated;
grant select, insert, update, delete on public.pv_saves to authenticated;

drop policy if exists pv_profiles_read on public.profiles;
create policy pv_profiles_read on public.profiles for select using (true);
drop policy if exists pv_profiles_add on public.profiles;
create policy pv_profiles_add on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists pv_posts_read on public.posts;
create policy pv_posts_read on public.posts for select using (true);
drop policy if exists pv_posts_add on public.posts;
create policy pv_posts_add on public.posts for insert to authenticated with check (user_id = auth.uid());
drop policy if exists pv_posts_del on public.posts;
create policy pv_posts_del on public.posts for delete to authenticated using (user_id = auth.uid());
drop policy if exists pv_saves on public.pv_saves;
create policy pv_saves on public.pv_saves to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

insert into storage.buckets (id, name, public) values ('posts', 'posts', true) on conflict (id) do update set public = true;
drop policy if exists pv_upload on storage.objects;
create policy pv_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text);

alter table public.posts add column if not exists media_type text not null default 'image';
alter table public.profiles add column if not exists bio text, add column if not exists avatar_url text;
drop policy if exists pv_profiles_edit on public.profiles;
create policy pv_profiles_edit on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create table if not exists public.pv_comments (
  id bigint generated always as identity primary key, post_id text not null,
  user_id uuid not null references auth.users on delete cascade, username text,
  body text not null check (char_length(body) between 1 and 500), created_at timestamptz default now());
alter table public.pv_comments enable row level security;
grant select on public.pv_comments to anon, authenticated;
grant insert on public.pv_comments to authenticated;
drop policy if exists pv_comments_read on public.pv_comments;
create policy pv_comments_read on public.pv_comments for select using (true);
drop policy if exists pv_comments_add on public.pv_comments;
create policy pv_comments_add on public.pv_comments for insert to authenticated with check (user_id = auth.uid());

create table if not exists public.pv_likes (user_id uuid references auth.users on delete cascade, post_id text, primary key (user_id, post_id));
alter table public.pv_likes enable row level security;
grant select on public.pv_likes to anon, authenticated;
grant insert, delete on public.pv_likes to authenticated;
drop policy if exists pv_likes_read on public.pv_likes;
create policy pv_likes_read on public.pv_likes for select using (true);
drop policy if exists pv_likes_add on public.pv_likes;
create policy pv_likes_add on public.pv_likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists pv_likes_del on public.pv_likes;
create policy pv_likes_del on public.pv_likes for delete to authenticated using (user_id = auth.uid());

create table if not exists public.pv_follows (follower uuid references auth.users on delete cascade, following uuid references auth.users on delete cascade, primary key (follower, following));
alter table public.pv_follows enable row level security;
grant select on public.pv_follows to anon, authenticated;
grant insert, delete on public.pv_follows to authenticated;
drop policy if exists pv_follows_read on public.pv_follows;
create policy pv_follows_read on public.pv_follows for select using (true);
drop policy if exists pv_follows_add on public.pv_follows;
create policy pv_follows_add on public.pv_follows for insert to authenticated with check (follower = auth.uid());
drop policy if exists pv_follows_del on public.pv_follows;
create policy pv_follows_del on public.pv_follows for delete to authenticated using (follower = auth.uid());

create table if not exists public.pv_reports (post_id text, user_id uuid references auth.users on delete cascade,
  created_at timestamptz default now(), primary key (post_id, user_id));
alter table public.pv_reports enable row level security;
grant insert on public.pv_reports to authenticated;
drop policy if exists pv_reports_add on public.pv_reports;
create policy pv_reports_add on public.pv_reports for insert to authenticated with check (user_id = auth.uid());

drop policy if exists pv_files_read on storage.objects;
create policy pv_files_read on storage.objects for select to authenticated
  using (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists pv_files_del on storage.objects;
create policy pv_files_del on storage.objects for delete to authenticated
  using (bucket_id = 'posts' and (storage.foldername(name))[1] = auth.uid()::text);

update storage.buckets set file_size_limit = 52428800,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime']
  where id = 'posts';

alter table public.pv_saves add column if not exists board text default '';

update storage.buckets set allowed_mime_types = array['image/*','video/*'] where id = 'posts';

alter table public.posts add column if not exists allow_download boolean not null default false;
grant update on public.posts to authenticated;
drop policy if exists pv_posts_edit on public.posts;
create policy pv_posts_edit on public.posts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.pv_collages (
  id bigint generated by default as identity primary key, user_id uuid not null references auth.users on delete cascade,
  title text, bg text, items jsonb not null default '[]', updated_at timestamptz default now());
alter table public.pv_collages enable row level security;
grant select, insert, update, delete on public.pv_collages to authenticated;
drop policy if exists pv_collages_own on public.pv_collages;
create policy pv_collages_own on public.pv_collages to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.profiles add column if not exists pv_handle text;
create unique index if not exists profiles_pv_handle_key on public.profiles (pv_handle);

grant delete on public.pv_comments to authenticated;
drop policy if exists pv_comments_del on public.pv_comments;
create policy pv_comments_del on public.pv_comments for delete to authenticated using (user_id = auth.uid());

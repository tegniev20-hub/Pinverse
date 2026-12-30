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
create table if not exists public.pv_reactions (
  user_id uuid references auth.users on delete cascade, post_id text,
  kind text not null check (kind in ('love','fire','interesting','wow')), primary key (user_id, post_id));
alter table public.pv_reactions enable row level security;
grant select on public.pv_reactions to anon, authenticated;
grant insert, update, delete on public.pv_reactions to authenticated;
drop policy if exists r_read on public.pv_reactions;
create policy r_read on public.pv_reactions for select using (true);
drop policy if exists r_own on public.pv_reactions;
create policy r_own on public.pv_reactions to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.pv_notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  actor_id uuid not null references auth.users on delete cascade,
  kind text not null, post_id text, is_read boolean not null default false, created_at timestamptz not null default now());
alter table public.pv_notifications enable row level security;
grant select on public.pv_notifications to authenticated;
grant update (is_read) on public.pv_notifications to authenticated;
drop policy if exists n_read on public.pv_notifications;
create policy n_read on public.pv_notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists n_mark on public.pv_notifications;
create policy n_mark on public.pv_notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.pv_notify() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(new); who uuid; target uuid; pin text;
begin
  if tg_argv[0] = 'follow' then
    who := r->>'follower'; target := r->>'following';
  else
    who := r->>'user_id'; pin := r->>'post_id';
    select user_id into target from public.posts where id::text = pin;
  end if;
  if target is null or target = who then return new; end if;
  if tg_argv[0] <> 'comment' then
    delete from public.pv_notifications where user_id = target and actor_id = who and kind = tg_argv[0] and post_id is not distinct from pin;
  end if;
  insert into public.pv_notifications (user_id, actor_id, kind, post_id) values (target, who, tg_argv[0], pin);
  return new;
end $$;
drop trigger if exists pv_n on public.pv_follows;
create trigger pv_n after insert on public.pv_follows for each row execute function public.pv_notify('follow');
drop trigger if exists pv_n on public.pv_likes;
create trigger pv_n after insert on public.pv_likes for each row execute function public.pv_notify('like');
drop trigger if exists pv_n on public.pv_reactions;
create trigger pv_n after insert or update on public.pv_reactions for each row execute function public.pv_notify('reaction');
drop trigger if exists pv_n on public.pv_comments;
create trigger pv_n after insert on public.pv_comments for each row execute function public.pv_notify('comment');

alter table public.posts add column if not exists audio_url text;
update storage.buckets set allowed_mime_types = array['image/*','video/*','audio/*'] where id = 'posts';

insert into storage.buckets (id, name, public) values ('music','music',true) on conflict (id) do update set public = true;
drop policy if exists pv_music_list on storage.objects;
create policy pv_music_list on storage.objects for select to authenticated using (bucket_id = 'music');
update storage.buckets set allowed_mime_types = array['image/*','video/*'] where id = 'posts';

create table if not exists public.pv_messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null references auth.users on delete cascade,
  recipient_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  is_read boolean not null default false, created_at timestamptz not null default now());
alter table public.pv_messages enable row level security;
grant select, insert on public.pv_messages to authenticated;
grant update (is_read) on public.pv_messages to authenticated;
drop policy if exists m_read on public.pv_messages;
create policy m_read on public.pv_messages for select to authenticated using (auth.uid() in (sender_id, recipient_id));
drop policy if exists m_send on public.pv_messages;
create policy m_send on public.pv_messages for insert to authenticated with check (
  sender_id = auth.uid() and sender_id <> recipient_id and (
    exists (select 1 from public.pv_follows f where f.follower = auth.uid() and f.following = recipient_id)
    or exists (select 1 from public.pv_messages m where m.sender_id = pv_messages.recipient_id and m.recipient_id = auth.uid())));
drop policy if exists m_mark on public.pv_messages;
create policy m_mark on public.pv_messages for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

-- скачивание для всех (автор может выключить на странице пина)
alter table public.posts alter column allow_download set default true;
update public.posts set allow_download = true;

alter table public.pv_messages add column if not exists post_id bigint;

create table if not exists public.pv_presence (user_id uuid primary key references auth.users on delete cascade,
  online boolean not null default true, last_seen timestamptz not null default now());
create or replace function public.pv_touch() returns trigger language plpgsql as $$ begin new.last_seen := now(); return new; end $$;
drop trigger if exists pv_touch on public.pv_presence;
create trigger pv_touch before insert or update on public.pv_presence for each row execute function public.pv_touch();
alter table public.pv_presence enable row level security;
grant select, insert, update on public.pv_presence to authenticated;
drop policy if exists p_read on public.pv_presence;
create policy p_read on public.pv_presence for select to authenticated using (true);
drop policy if exists p_own on public.pv_presence;
create policy p_own on public.pv_presence to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.pv_blocks (user_id uuid references auth.users on delete cascade,
  blocked_id uuid references auth.users on delete cascade, primary key (user_id, blocked_id));
create table if not exists public.pv_hidden (user_id uuid references auth.users on delete cascade,
  other_id uuid references auth.users on delete cascade, hidden_at timestamptz not null default now(), primary key (user_id, other_id));
create table if not exists public.pv_user_reports (id bigint generated always as identity primary key,
  user_id uuid references auth.users on delete cascade, reported_id uuid, created_at timestamptz default now());
alter table public.pv_blocks enable row level security;
alter table public.pv_hidden enable row level security;
alter table public.pv_user_reports enable row level security;
grant select, insert, delete on public.pv_blocks to authenticated;
grant select, insert, update on public.pv_hidden to authenticated;
grant insert on public.pv_user_reports to authenticated;
drop policy if exists b_own on public.pv_blocks;
create policy b_own on public.pv_blocks to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists h_own on public.pv_hidden;
create policy h_own on public.pv_hidden to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists ur_add on public.pv_user_reports;
create policy ur_add on public.pv_user_reports for insert to authenticated with check (user_id = auth.uid());

create or replace function public.pv_blocked(a uuid, b uuid) returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from public.pv_blocks where (user_id = a and blocked_id = b) or (user_id = b and blocked_id = a)) $$;
drop policy if exists m_send on public.pv_messages;
create policy m_send on public.pv_messages for insert to authenticated with check (
  sender_id = auth.uid() and sender_id <> recipient_id and not public.pv_blocked(sender_id, recipient_id) and (
    exists (select 1 from public.pv_follows f where f.follower = auth.uid() and f.following = recipient_id)
    or exists (select 1 from public.pv_messages m where m.sender_id = pv_messages.recipient_id and m.recipient_id = auth.uid())));

alter table public.pv_messages add column if not exists reply_to bigint references public.pv_messages(id) on delete set null;
grant delete on public.pv_messages to authenticated;
drop policy if exists m_del on public.pv_messages;
create policy m_del on public.pv_messages for delete to authenticated using (sender_id = auth.uid());

create table if not exists public.pv_msg_reactions (
  message_id bigint references public.pv_messages(id) on delete cascade,
  user_id uuid references auth.users on delete cascade,
  emoji text not null check (emoji in ('❤️','😂','😍','😮','👍','👎')),
  primary key (message_id, user_id));
alter table public.pv_msg_reactions enable row level security;
grant select, insert, update, delete on public.pv_msg_reactions to authenticated;
drop policy if exists mr_read on public.pv_msg_reactions;
create policy mr_read on public.pv_msg_reactions for select to authenticated
  using (exists (select 1 from public.pv_messages m where m.id = message_id));
drop policy if exists mr_own on public.pv_msg_reactions;
create policy mr_own on public.pv_msg_reactions to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.pv_messages m where m.id = message_id));

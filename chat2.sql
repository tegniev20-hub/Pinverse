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

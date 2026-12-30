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

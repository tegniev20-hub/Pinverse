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

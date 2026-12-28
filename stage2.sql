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

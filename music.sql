alter table public.posts add column if not exists audio_url text;
insert into storage.buckets (id, name, public) values ('music','music',true) on conflict (id) do update set public = true;
drop policy if exists pv_music_list on storage.objects;
create policy pv_music_list on storage.objects for select to authenticated using (bucket_id = 'music');
update storage.buckets set allowed_mime_types = array['image/*','video/*'] where id = 'posts';

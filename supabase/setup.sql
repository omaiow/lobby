-- Run once in the Supabase SQL editor. Re-running preserves existing records.
begin;
create table if not exists public.lobby_state (
 id int primary key check (id = 1),
 revision bigint not null default 0,
 data jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now()
);
alter table public.lobby_state enable row level security;
revoke all on public.lobby_state from public, anon, authenticated;
grant select, update on public.lobby_state to service_role;
insert into public.lobby_state(id) values (1) on conflict do nothing;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('lobby-media','lobby-media',true,5242880,array['image/jpeg','image/png'])
on conflict (id) do update set public=true,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists lobby_media_insert on storage.objects;
create policy lobby_media_insert on storage.objects for insert to authenticated
with check (bucket_id='lobby-media' and (storage.foldername(name))[1]=(select auth.uid()::text)
 and lower(storage.extension(name)) in ('jpg','png'));
commit;

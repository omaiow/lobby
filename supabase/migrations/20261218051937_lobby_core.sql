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

-- Publish only the revision. The app fetches each user's filtered view via /api/lobby.
create table public.lobby_revision (
  id int primary key check (id = 1),
  revision bigint not null
);
alter table public.lobby_revision enable row level security;
revoke all on public.lobby_revision from public, anon, authenticated;
grant select on public.lobby_revision to authenticated;
create policy "Members can observe changes" on public.lobby_revision
  for select to authenticated using (true);
insert into public.lobby_revision select id, revision from public.lobby_state;

create function public.publish_lobby_revision()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.lobby_revision set revision = new.revision where id = new.id;
  return new;
end;
$$;
revoke execute on function public.publish_lobby_revision() from public, anon, authenticated;
create trigger lobby_changed after update of revision on public.lobby_state
  for each row execute function public.publish_lobby_revision();
alter publication supabase_realtime add table public.lobby_revision;

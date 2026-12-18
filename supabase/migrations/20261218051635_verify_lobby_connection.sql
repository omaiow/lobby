create table public.todos (title text not null);
alter table public.todos enable row level security;
revoke all on public.todos from public, anon, authenticated;
grant select on public.todos to anon, authenticated;
create policy "Anyone can read test titles" on public.todos
  for select to anon, authenticated using (true);
insert into public.todos(title) values ('Lobby connection verified');

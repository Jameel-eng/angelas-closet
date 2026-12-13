-- ─────────────────────────────────────────────────────────────
--  Atelier — Supabase setup. Paste this whole file into
--  Supabase → SQL Editor → Run. Safe to run more than once.
--  All tables are locked (RLS, no policies). The app can only
--  use the app_* functions below, which check a session token,
--  keep every closet private, and let only admins manage users.
-- ─────────────────────────────────────────────────────────────
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.accounts (
  username   text primary key,
  pass_hash  text not null,
  role       text not null default 'user' check (role in ('admin','user')),
  created_at timestamptz not null default now()
);
create unique index if not exists accounts_lower_idx on public.accounts (lower(username));

create table if not exists public.sessions (
  token      text primary key,
  username   text not null references public.accounts(username) on delete cascade on update cascade,
  expires_at timestamptz not null default now() + interval '30 days'
);

create table if not exists public.items (
  id         uuid primary key default gen_random_uuid(),
  owner      text not null references public.accounts(username) on delete cascade on update cascade,
  data       jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists items_owner_idx on public.items(owner);

create table if not exists public.looks (
  id         uuid primary key default gen_random_uuid(),
  owner      text not null references public.accounts(username) on delete cascade on update cascade,
  data       jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists looks_owner_idx on public.looks(owner);

alter table public.accounts enable row level security;
alter table public.sessions enable row level security;
alter table public.items    enable row level security;
alter table public.looks    enable row level security;
revoke all on public.accounts, public.sessions, public.items, public.looks from anon, authenticated;

-- The admin account (password stored as a bcrypt hash only)
insert into public.accounts(username, pass_hash, role)
values ('Jamil', '$2a$10$mf7Y/agvb7V.ufCMILcFRe6g3GlOzHKrZfnAi3yodkxy/Gw6723fS', 'admin')
on conflict (username) do nothing;

-- ── helpers ────────────────────────────────────────────────
create or replace function public._auth(p_token text) returns public.accounts
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts;
begin
  select acc.* into a from public.sessions s join public.accounts acc on acc.username = s.username
   where s.token = p_token and s.expires_at > now();
  if not found then raise exception 'Session expired. Please sign in again.' using errcode = '28000'; end if;
  return a;
end $$;

create or replace function public._closet(a public.accounts, p_owner text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare o text;
begin
  if p_owner is null or lower(p_owner) = lower(a.username) then return a.username; end if;
  if a.role <> 'admin' then raise exception 'Not allowed'; end if;
  select username into o from public.accounts where lower(username) = lower(p_owner);
  if o is null then raise exception 'No such user'; end if;
  return o;
end $$;

-- ── auth ───────────────────────────────────────────────────
create or replace function public.app_login(p_username text, p_password text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts; t text;
begin
  select * into a from public.accounts where lower(username) = lower(trim(p_username));
  if not found or a.pass_hash <> extensions.crypt(p_password, a.pass_hash) then
    perform pg_sleep(0.4);
    raise exception 'Wrong username or password';
  end if;
  delete from public.sessions where expires_at < now();
  t := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.sessions(token, username) values (t, a.username);
  return json_build_object('token', t, 'username', a.username, 'role', a.role);
end $$;

create or replace function public.app_me(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin return json_build_object('username', a.username, 'role', a.role); end $$;

create or replace function public.app_logout(p_token text) returns void
language sql security definer set search_path = public as $$
  delete from public.sessions where token = p_token;
$$;

-- ── closet items ───────────────────────────────────────────
create or replace function public.app_list_items(p_token text, p_owner text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token); o text := public._closet(a, p_owner);
begin
  return coalesce((select jsonb_agg(data || jsonb_build_object('id', id, 'owner', owner, 'created_at', created_at) order by created_at desc)
                   from public.items where owner = o), '[]'::jsonb);
end $$;

create or replace function public.app_save_item(p_token text, p_owner text, p_item jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token); o text := public._closet(a, p_owner);
        clean jsonb := p_item - 'id' - 'owner' - 'created_at'; r public.items;
begin
  if p_item ? 'id' and (p_item->>'id') is not null then
    update public.items set data = clean
     where id = (p_item->>'id')::uuid and (owner = a.username or a.role = 'admin') returning * into r;
    if not found then raise exception 'Item not found'; end if;
  else
    insert into public.items(owner, data) values (o, clean) returning * into r;
  end if;
  return r.data || jsonb_build_object('id', r.id, 'owner', r.owner, 'created_at', r.created_at);
end $$;

create or replace function public.app_delete_item(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin delete from public.items where id = p_id and (owner = a.username or a.role = 'admin'); end $$;

-- ── saved looks ────────────────────────────────────────────
create or replace function public.app_list_looks(p_token text, p_owner text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token); o text := public._closet(a, p_owner);
begin
  return coalesce((select jsonb_agg(data || jsonb_build_object('id', id, 'owner', owner, 'created_at', created_at) order by created_at desc)
                   from public.looks where owner = o), '[]'::jsonb);
end $$;

create or replace function public.app_save_look(p_token text, p_owner text, p_look jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token); o text := public._closet(a, p_owner); r public.looks;
begin
  insert into public.looks(owner, data) values (o, p_look - 'id' - 'owner' - 'created_at') returning * into r;
  return r.data || jsonb_build_object('id', r.id, 'owner', r.owner, 'created_at', r.created_at);
end $$;

create or replace function public.app_delete_look(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin delete from public.looks where id = p_id and (owner = a.username or a.role = 'admin'); end $$;

-- ── admin: users ───────────────────────────────────────────
create or replace function public.app_list_users(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'username', u.username, 'role', u.role, 'created_at', u.created_at,
      'items', (select count(*) from public.items i where i.owner = u.username),
      'looks', (select count(*) from public.looks l where l.owner = u.username)) order by u.created_at)
    from public.accounts u), '[]'::jsonb);
end $$;

create or replace function public.app_create_user(p_token text, p_username text, p_password text, p_role text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token); u text := trim(p_username);
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  if u !~ '^[A-Za-z0-9_.-]{2,32}$' then raise exception 'Username: 2–32 letters, numbers, dot, dash or underscore'; end if;
  if length(coalesce(p_password, '')) < 4 then raise exception 'Password must be at least 4 characters'; end if;
  if exists (select 1 from public.accounts where lower(username) = lower(u)) then raise exception 'That username is taken'; end if;
  insert into public.accounts(username, pass_hash, role)
  values (u, extensions.crypt(p_password, extensions.gen_salt('bf', 10)), case when p_role = 'admin' then 'admin' else 'user' end);
end $$;

create or replace function public.app_update_user(p_token text, p_username text, p_password text, p_role text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token); t public.accounts;
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  select * into t from public.accounts where lower(username) = lower(p_username);
  if not found then raise exception 'No such user'; end if;
  if p_password is not null then
    if length(p_password) < 4 then raise exception 'Password must be at least 4 characters'; end if;
    update public.accounts set pass_hash = extensions.crypt(p_password, extensions.gen_salt('bf', 10)) where username = t.username;
    if t.username <> a.username then delete from public.sessions where username = t.username; end if;
  end if;
  if p_role is not null then
    if t.username = a.username and p_role <> 'admin' then raise exception 'You cannot remove your own admin rights'; end if;
    update public.accounts set role = case when p_role = 'admin' then 'admin' else 'user' end where username = t.username;
  end if;
end $$;

create or replace function public.app_delete_user(p_token text, p_username text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  if lower(p_username) = lower(a.username) then raise exception 'You cannot delete your own account'; end if;
  delete from public.accounts where lower(username) = lower(p_username);
end $$;

-- ── permissions: only the app_* functions are callable ─────
revoke all on function public._auth(text) from public, anon, authenticated;
revoke all on function public._closet(public.accounts, text) from public, anon, authenticated;
grant execute on function
  public.app_login(text, text), public.app_me(text), public.app_logout(text),
  public.app_list_items(text, text), public.app_save_item(text, text, jsonb), public.app_delete_item(text, uuid),
  public.app_list_looks(text, text), public.app_save_look(text, text, jsonb), public.app_delete_look(text, uuid),
  public.app_list_users(text), public.app_create_user(text, text, text, text),
  public.app_update_user(text, text, text, text), public.app_delete_user(text, text)
to anon, authenticated;

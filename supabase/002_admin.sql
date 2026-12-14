-- ─────────────────────────────────────────────────────────────
--  Angela's Closet — admin control upgrade (run after setup.sql).
--  Adds: suspended accounts, last login/seen, app settings
--  (announcement, maintenance lock, stylist strictness), an
--  activity log, rename / sign-out / clear-closet actions,
--  moving or copying pieces between closets, and full backups.
-- ─────────────────────────────────────────────────────────────
alter table public.accounts add column if not exists suspended boolean not null default false;
alter table public.accounts add column if not exists last_login timestamptz;
alter table public.accounts add column if not exists last_seen timestamptz;

create table if not exists public.settings (key text primary key, value jsonb not null);
create table if not exists public.activity (id bigserial primary key, at timestamptz not null default now(), actor text, action text not null, target text, detail text);
create index if not exists activity_at_idx on public.activity(at desc);
alter table public.settings enable row level security;
alter table public.activity enable row level security;
revoke all on public.settings, public.activity from anon, authenticated;

create or replace function public._log(p_action text, p_target text, p_detail text) returns void
language sql security definer set search_path = public as $$
  insert into public.activity(actor, action, target, detail) values (nullif(current_setting('app.actor', true), ''), p_action, p_target, p_detail);
$$;

create or replace function public._setting(p_key text) returns jsonb
language sql stable security definer set search_path = public as $$
  select value from public.settings where key = p_key;
$$;

-- session check: also blocks suspended accounts and records who is acting
create or replace function public._auth(p_token text) returns public.accounts
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts;
begin
  select acc.* into a from public.sessions s join public.accounts acc on acc.username = s.username
   where s.token = p_token and s.expires_at > now();
  if not found then raise exception 'Session expired. Please sign in again.' using errcode = '28000'; end if;
  if a.suspended then raise exception 'This account is suspended. Contact the administrator.' using errcode = '28000'; end if;
  if a.role <> 'admin' and coalesce((public._setting('maintenance')->>'on')::boolean, false) then
    raise exception 'The closet is closed for maintenance. Please come back soon.' using errcode = '28000'; end if;
  perform set_config('app.actor', a.username, true);
  if a.last_seen is null or a.last_seen < now() - interval '2 minutes' then
    update public.accounts set last_seen = now() where username = a.username; end if;
  return a;
end $$;

create or replace function public.app_login(p_username text, p_password text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts; t text;
begin
  select * into a from public.accounts where lower(username) = lower(trim(p_username));
  if not found or a.pass_hash <> extensions.crypt(p_password, a.pass_hash) then
    perform public._log('login_failed', coalesce(a.username, trim(p_username)), null);
    perform pg_sleep(0.4);
    return json_build_object('error', 'Wrong username or password');
  end if;
  if a.suspended then
    perform public._log('login_blocked', a.username, 'suspended');
    return json_build_object('error', 'This account is suspended. Contact the administrator.');
  end if;
  if a.role <> 'admin' and coalesce((public._setting('maintenance')->>'on')::boolean, false) then
    perform public._log('login_blocked', a.username, 'maintenance');
    return json_build_object('error', 'The closet is closed for maintenance. Please come back soon.');
  end if;
  delete from public.sessions where expires_at < now();
  t := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.sessions(token, username) values (t, a.username);
  update public.accounts set last_login = now(), last_seen = now() where username = a.username;
  perform set_config('app.actor', a.username, true);
  perform public._log('login', a.username, null);
  return json_build_object('token', t, 'username', a.username, 'role', a.role);
end $$;

-- automatic activity log for account changes and closet changes
create or replace function public._trg_accounts() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform public._log('user_created', new.username, new.role);
  elsif tg_op = 'DELETE' then perform public._log('user_deleted', old.username, null);
  else
    if new.username <> old.username then perform public._log('user_renamed', new.username, 'was ' || old.username); end if;
    if new.role <> old.role then perform public._log('role_changed', new.username, new.role); end if;
    if new.suspended <> old.suspended then perform public._log(case when new.suspended then 'user_suspended' else 'user_restored' end, new.username, null); end if;
    if new.pass_hash <> old.pass_hash then perform public._log('password_changed', new.username, null); end if;
  end if;
  return null;
end $$;
drop trigger if exists accounts_log on public.accounts;
create trigger accounts_log after insert or delete or update of username, role, suspended, pass_hash on public.accounts
  for each row execute function public._trg_accounts();

create or replace function public._trg_items() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform public._log('item_added', new.owner, new.data->>'name');
  elsif tg_op = 'DELETE' then perform public._log('item_deleted', old.owner, old.data->>'name');
  elsif new.owner <> old.owner then perform public._log('item_moved', new.owner, coalesce(new.data->>'name', '') || ' (from ' || old.owner || ')');
  end if;
  return null;
end $$;
drop trigger if exists items_log on public.items;
create trigger items_log after insert or delete or update of owner on public.items
  for each row execute function public._trg_items();

-- settings: everyone signed in can read; only admins can change
create or replace function public.app_settings(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin return coalesce((select jsonb_object_agg(key, value) from public.settings), '{}'::jsonb); end $$;

create or replace function public.app_set_setting(p_token text, p_key text, p_value jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  if p_key not in ('announcement', 'maintenance', 'strictness') then raise exception 'Unknown setting'; end if;
  insert into public.settings(key, value) values (p_key, p_value) on conflict (key) do update set value = excluded.value;
  perform public._log('setting_changed', p_key, left(p_value::text, 200));
end $$;

create or replace function public.app_list_users(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'username', u.username, 'role', u.role, 'created_at', u.created_at, 'suspended', u.suspended,
      'last_login', u.last_login, 'last_seen', u.last_seen,
      'sessions', (select count(*) from public.sessions s where s.username = u.username and s.expires_at > now()),
      'items', (select count(*) from public.items i where i.owner = u.username),
      'looks', (select count(*) from public.looks l where l.owner = u.username)) order by u.created_at)
    from public.accounts u), '[]'::jsonb);
end $$;

-- one entry point for the stronger admin actions
create or replace function public.app_admin_user(p_token text, p_username text, p_action text, p_value text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token); t public.accounts; n text := trim(coalesce(p_value, ''));
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  select * into t from public.accounts where lower(username) = lower(p_username);
  if not found then raise exception 'No such user'; end if;
  if p_action = 'rename' then
    if n !~ '^[A-Za-z0-9_.-]{2,32}$' then raise exception 'Username: 2–32 letters, numbers, dot, dash or underscore'; end if;
    if exists (select 1 from public.accounts where lower(username) = lower(n) and username <> t.username) then raise exception 'That username is taken'; end if;
    update public.accounts set username = n where username = t.username;
  elsif p_action in ('suspend', 'unsuspend') then
    if t.username = a.username then raise exception 'You cannot suspend yourself'; end if;
    update public.accounts set suspended = (p_action = 'suspend') where username = t.username;
    if p_action = 'suspend' then delete from public.sessions where username = t.username; end if;
  elsif p_action = 'signout' then
    delete from public.sessions where username = t.username and (t.username <> a.username or token <> p_token);
    perform public._log('signed_out', t.username, 'all devices');
  elsif p_action = 'clear_closet' then
    delete from public.items where owner = t.username;
    perform public._log('closet_cleared', t.username, null);
  elsif p_action = 'clear_looks' then
    delete from public.looks where owner = t.username;
    perform public._log('looks_cleared', t.username, null);
  else raise exception 'Unknown action'; end if;
end $$;

create or replace function public.app_move_item(p_token text, p_id uuid, p_to text, p_copy boolean) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token); o text;
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  select username into o from public.accounts where lower(username) = lower(p_to);
  if o is null then raise exception 'No such user'; end if;
  if p_copy then insert into public.items(owner, data) select o, data from public.items where id = p_id;
  else update public.items set owner = o where id = p_id; end if;
  if not found then raise exception 'Item not found'; end if;
end $$;

create or replace function public.app_activity(p_token text, p_limit int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.at desc) from
    (select at, actor, action, target, detail from public.activity order by at desc limit least(greatest(coalesce(p_limit, 200), 1), 1000)) x), '[]'::jsonb);
end $$;

create or replace function public.app_export(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  perform public._log('backup_downloaded', null, null);
  return jsonb_build_object(
    'app', 'Angelas Closet', 'exported_at', now(),
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('username', username, 'role', role, 'suspended', suspended, 'created_at', created_at)), '[]') from public.accounts),
    'items', (select coalesce(jsonb_agg(data || jsonb_build_object('id', id, 'owner', owner, 'created_at', created_at)), '[]') from public.items),
    'looks', (select coalesce(jsonb_agg(data || jsonb_build_object('id', id, 'owner', owner, 'created_at', created_at)), '[]') from public.looks),
    'settings', (select coalesce(jsonb_object_agg(key, value), '{}') from public.settings));
end $$;

revoke all on function public._log(text, text, text) from public, anon, authenticated;
revoke all on function public._setting(text) from public, anon, authenticated;
revoke all on function public._trg_accounts() from public, anon, authenticated;
revoke all on function public._trg_items() from public, anon, authenticated;
grant execute on function
  public.app_settings(text), public.app_set_setting(text, text, jsonb), public.app_admin_user(text, text, text, text),
  public.app_move_item(text, uuid, text, boolean), public.app_activity(text, int), public.app_export(text)
to anon, authenticated;
